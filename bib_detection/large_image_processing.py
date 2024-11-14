# new_main.py - Core detector for large images
import numpy as np
import cv2
from paddleocr import PaddleOCR
import re
from collections import Counter

class BibNumberDetector:
    def __init__(self):
        # Initialize OCR with settings optimized for large images
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.15,
            det_db_box_thresh=0.15,
            rec_model_dir='ch_PP-OCRv3_rec',
            det_limit_side_len=2880  # Higher limit for large images
        )
        self.number_frequencies = Counter()

    def preprocess_image(self, image):
        """Enhanced preprocessing for large images."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Enhance contrast with CLAHE
            clahe = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8,8))
            enhanced = clahe.apply(gray)
            
            # Apply unsharp masking
            gaussian = cv2.GaussianBlur(enhanced, (0, 0), 2.0)
            unsharp = cv2.addWeighted(enhanced, 2.0, gaussian, -1.0, 0)
            
            # Bilateral filter for noise reduction
            denoised = cv2.bilateralFilter(unsharp, 9, 75, 75)
            
            # Adaptive thresholding
            thresh = cv2.adaptiveThreshold(
                denoised,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY_INV,
                25,
                5
            )
            
            # Morphological operations
            kernel = np.ones((2,2), np.uint8)
            cleaned = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
            
            return cleaned
            
        except Exception as e:
            print(f"Error in preprocessing: {str(e)}")
            return image

    def validate_bib_number(self, text, confidence):
        """Enhanced bib number validation for large images."""
        try:
            text = text.strip()
            numbers = re.findall(r'\d{4,5}', text)  # Look for 4-5 digit numbers
            
            if numbers:
                number = numbers[0]
                if len(number) == 5:
                    required_confidence = 0.80
                elif len(number) == 4:
                    required_confidence = 0.90
                else:
                    return None
                    
                if confidence >= required_confidence:
                    return number
                        
            return None
        except Exception as e:
            print(f"Error in number validation: {str(e)}")
            return None

    def _are_numbers_similar(self, num1, num2):
        """Check if two numbers are similar."""
        str1, str2 = str(num1), str(num2)
        
        if abs(len(str1) - len(str2)) > 1:
            return False
        
        if len(str1) == len(str2):
            differences = sum(1 for a, b in zip(str1, str2) if a != b)
            return differences <= 1
        
        return False

    def _process_version(self, image_version, valid_detections):
        """Process a single version of the image."""
        result = self.ocr.ocr(image_version)
        if result and len(result) > 0 and result[0] is not None:
            for line in result[0]:
                if isinstance(line, list) and len(line) >= 2:
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    text = ''.join(filter(lambda x: x.isdigit() or x.isspace(), text))
                    bib_number = self.validate_bib_number(text, confidence)
                    
                    if bib_number:
                        should_add = True
                        numbers_to_remove = []
                        
                        for existing_number in list(valid_detections):
                            if self._are_numbers_similar(bib_number, existing_number):
                                if confidence > valid_detections[existing_number]:
                                    numbers_to_remove.append(existing_number)
                                else:
                                    should_add = False
                                    break
                        
                        for num in numbers_to_remove:
                            del valid_detections[num]
                        
                        if should_add:
                            valid_detections[bib_number] = confidence

    def process_image(self, image, image_name=""):
        """Process a single image with multiple preprocessing techniques."""
        try:
            valid_detections = {}
            
            # Create ROI mask
            height, width = image.shape[:2]
            roi_mask = np.zeros((height, width), dtype=np.uint8)
            roi_mask[height//4:3*height//4, width//4:3*width//4] = 255
            
            # Process original image
            rgb_version = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            self._process_version(rgb_version, valid_detections)
            
            # Process preprocessed version
            preprocessed = self.preprocess_image(image)
            preprocessed = cv2.bitwise_and(preprocessed, preprocessed, mask=roi_mask)
            self._process_version(preprocessed, valid_detections)
            
            # Try with increased contrast
            contrast = cv2.convertScaleAbs(image, alpha=2.0, beta=-50)
            self._process_version(contrast, valid_detections)
            
            # Try multiple scales
            scales = [0.75, 1.25, 1.5, 2.0]
            for scale in scales:
                width = int(image.shape[1] * scale)
                height = int(image.shape[0] * scale)
                resized = cv2.resize(image, (width, height))
                self._process_version(resized, valid_detections)
                
                resized_prep = cv2.resize(preprocessed, (width, height))
                self._process_version(resized_prep, valid_detections)

            detected_numbers = list(valid_detections.keys())
            if detected_numbers:
                print(f"Detected bib numbers in {image_name}: {', '.join(detected_numbers)}")
            else:
                print(f"No bib numbers detected in {image_name}")

            return detected_numbers, valid_detections

        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return [], {}
