import numpy as np
import cv2
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
import re
from collections import Counter
from typing import Tuple, List, Dict

class BibNumberDetector:
    def __init__(self):
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.2,  # Lowered threshold for better detection
            det_db_box_thresh=0.2,  # Lowered threshold for better detection
            det_limit_side_len=1280,  # Increased size limit
            enable_mkldnn=True,
            cpu_threads=4,
            rec_model_dir='ch_PP-OCRv3_rec',  # Use newer model
            det_model_dir='ch_PP-OCRv3_det'   # Use newer model
        )
        self.min_bib = 100
        self.max_bib = 9999
        self.preprocess_cache = {}

    def enhance_image(self, image: np.ndarray) -> List[np.ndarray]:
        """Enhanced image preprocessing pipeline returning multiple processed versions."""
        try:
            results = []
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Version 1: CLAHE with bilateral filter
            clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))
            enhanced1 = clahe.apply(gray)
            denoised1 = cv2.bilateralFilter(enhanced1, 9, 75, 75)
            thresh1 = cv2.adaptiveThreshold(
                denoised1, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                cv2.THRESH_BINARY, 11, 2
            )
            results.append(thresh1)
            
            # Version 2: Sharpening with different threshold
            kernel = np.array([[-1,-1,-1], [-1,9,-1], [-1,-1,-1]])
            sharpened = cv2.filter2D(gray, -1, kernel)
            thresh2 = cv2.adaptiveThreshold(
                sharpened, 255, cv2.ADAPTIVE_THRESH_MEAN_C,
                cv2.THRESH_BINARY, 15, 5
            )
            results.append(thresh2)
            
            # Version 3: Original with different preprocessing
            blurred = cv2.GaussianBlur(gray, (5,5), 0)
            thresh3 = cv2.threshold(blurred, 0, 255, 
                cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
            results.append(thresh3)
            
            return results
            
        except Exception as e:
            print(f"Error in enhance_image: {str(e)}")
            return [image]

    def clean_and_validate_number(self, text: str) -> str:
        """Clean and validate detected text as a bib number."""
        try:
            # Aggressive cleaning
            text = str(text).strip()
            text = text.upper()
            text = text.replace('O', '0').replace('I', '1').replace('l', '1')
            text = text.replace('B', '8').replace('S', '5').replace('Z', '2')
            text = re.sub(r'[^0-9]', '', text)  # Remove all non-digits
            
            if not text:
                return None
                
            # Handle potential leading zeros
            text = text.lstrip('0')
            if not text:
                return None
                
            # Validate length
            if len(text) < 3 or len(text) > 4:
                return None
                
            # Validate range
            num_val = int(text)
            if num_val < self.min_bib or num_val > self.max_bib:
                return None
                
            return text
            
        except Exception as e:
            print(f"Error in clean_and_validate_number: {str(e)}")
            return None

    def process_detection(self, line) -> Tuple[str, float]:
        """Safely process a single detection line."""
        try:
            # Handle different PaddleOCR result formats
            if isinstance(line, list):
                if len(line) >= 2 and isinstance(line[1], tuple):
                    text, confidence = line[1]
                    return str(text), float(confidence)
                elif len(line) >= 2:
                    text = str(line[1])
                    bbox = line[0] if len(line) > 2 else None
                    # Calculate confidence based on bounding box if available
                    confidence = 0.8 if bbox else 0.6
                    return text, confidence
            elif isinstance(line, tuple):
                return str(line[0]), float(line[1]) if len(line) > 1 else 0.6
                
            return "", 0.0
            
        except Exception as e:
            print(f"Error in process_detection: {str(e)}")
            return "", 0.0

    def process_image(self, image: np.ndarray, image_name: str = "") -> Tuple[List[str], Dict[str, float]]:
        """Process image with improved detection."""
        try:
            # Convert to RGB
            img_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            
            # Calculate image hash
            img_hash = hash(img_rgb.tobytes())
            
            # Get preprocessed versions
            if img_hash in self.preprocess_cache:
                enhanced_versions = self.preprocess_cache[img_hash]
            else:
                enhanced_versions = self.enhance_image(img_rgb)
                self.preprocess_cache[img_hash] = enhanced_versions
                
                if len(self.preprocess_cache) > 100:
                    self.preprocess_cache.clear()
            
            # Process multiple rotations and versions
            rotations = [0, 90, 180, 270]  # Added more rotation angles
            valid_detections = {}
            
            for enhanced_img in enhanced_versions:
                for angle in rotations:
                    try:
                        rotated = rotate(enhanced_img, -angle, reshape=True) if angle != 0 else enhanced_img
                        result = self.ocr.ocr(rotated)
                        
                        if result and isinstance(result, list) and len(result) > 0:
                            lines = result[0] if isinstance(result[0], list) else result
                            
                            for line in lines:
                                if line is None:
                                    continue
                                    
                                text, confidence = self.process_detection(line)
                                
                                if not text:
                                    continue
                                    
                                number = self.clean_and_validate_number(text)
                                if not number:
                                    continue
                                    
                                # More lenient confidence thresholds
                                min_confidence = 0.6 if len(number) == 3 else 0.5
                                if confidence < min_confidence:
                                    continue
                                    
                                # Handle conflicts
                                has_conflict = False
                                for existing_num in list(valid_detections.keys()):
                                    if number in existing_num or existing_num in number:
                                        if confidence > valid_detections[existing_num]:
                                            del valid_detections[existing_num]
                                        else:
                                            has_conflict = True
                                            break
                                            
                                if not has_conflict:
                                    valid_detections[number] = confidence
                                    
                    except Exception as e:
                        print(f"Error processing rotation {angle}: {str(e)}")
                        continue
            
            # Sort by confidence
            detected_numbers = sorted(
                valid_detections.keys(),
                key=lambda x: valid_detections[x],
                reverse=True
            )
            
            # Print debug info
            if not detected_numbers:
                print(f"No numbers detected in {image_name}")
            else:
                print(f"Detected in {image_name}: {detected_numbers} with confidences: {[valid_detections[n] for n in detected_numbers]}")
            
            return detected_numbers, valid_detections
            
        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return [], {}