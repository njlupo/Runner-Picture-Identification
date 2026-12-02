# small_image_processing.py
import os
import io
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from typing import Dict, List, Tuple, Optional
import re
import logging
import base64
from paddleocr import PaddleOCR

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class BibNumberDetector:
    def __init__(self):
        # Initialize OCR with optimized parameters
        self.ocr = PaddleOCR(
            use_angle_cls=False,
            lang='en',
            show_log=False,
            det_db_thresh=0.2,
            det_db_box_thresh=0.2,
            rec_model_dir=str(Path(__file__).resolve().parent / 'ch_PP-OCRv3_rec'),
            det_limit_side_len=960,
            cpu_threads=2
        )
        
        self.number_pattern = re.compile(r'\d{3,5}')
        self.min_confidence = 0.45
        self.roi_padding = 0.1

    def preprocess_image(self, image: np.ndarray) -> np.ndarray:
        """Preprocess image for better OCR results."""
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
            
        brightness = np.mean(gray)
        contrast = np.std(gray)
        
        if brightness < 100 or brightness > 200:
            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
            gray = clahe.apply(gray)
            
        if contrast < 40:
            gray = cv2.convertScaleAbs(gray, alpha=1.3, beta=0)
            
        denoised = cv2.fastNlMeansDenoising(
            gray,
            h=10,
            templateWindowSize=7,
            searchWindowSize=21
        )
        
        return denoised

    def detect_roi(self, image: np.ndarray) -> List[Tuple[int, int, int, int]]:
        """Detect regions of interest in the image."""
        _, binary = cv2.threshold(image, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        rois = []
        height, width = image.shape[:2]
        min_area = (height * width) * 0.001
        
        for contour in contours:
            area = cv2.contourArea(contour)
            if area > min_area:
                x, y, w, h = cv2.boundingRect(contour)
                pad_x = int(w * self.roi_padding)
                pad_y = int(h * self.roi_padding)
                x1 = max(0, x - pad_x)
                y1 = max(0, y - pad_y)
                x2 = min(width, x + w + pad_x)
                y2 = min(height, y + h + pad_y)
                rois.append((x1, y1, x2, y2))
                
        return rois

    def validate_number(self, text: str, confidence: float) -> Optional[str]:
        """Validate detected text as a bib number."""
        if not text or confidence < self.min_confidence:
            return None
            
        match = self.number_pattern.search(text)
        if not match:
            return None
            
        number = match.group()
        if 3 <= len(number) <= 5:
            return number
            
        return None

    def process_image(self, image: np.ndarray, image_path: str = "") -> Tuple[List[str], Dict[str, float]]:
        """Process a single image and return detected numbers with confidence scores."""
        try:
            processed = self.preprocess_image(image)
            rois = self.detect_roi(processed)
            
            valid_detections = {}
            for x1, y1, x2, y2 in rois:
                roi = image[y1:y2, x1:x2]
                result = self.ocr.ocr(roi)
                if not result or not result[0]:
                    continue
                    
                for line in result[0]:
                    if not isinstance(line, list) or len(line) < 2:
                        continue
                        
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    bib_number = self.validate_number(text, confidence)
                    if bib_number and (bib_number not in valid_detections or 
                                     confidence > valid_detections[bib_number]):
                        valid_detections[bib_number] = confidence
            
            detected_numbers = sorted(
                valid_detections.keys(),
                key=lambda x: valid_detections[x],
                reverse=True
            )
            
            if detected_numbers:
                logger.info(f"Detected in {image_path}: {detected_numbers}")
            
            return detected_numbers, valid_detections
            
        except Exception as e:
            logger.error(f"Error processing image {image_path}: {str(e)}")
            return [], {}

    def process_image_batch(self, images: List[Dict]) -> Dict[str, Dict]:
        """Process multiple images and return results without Firestore updates."""
        results = {}
        
        for img in images:
            try:
                # Process image
                image_data = base64.b64decode(img['data']) if isinstance(img['data'], str) else img['data']
                image = Image.open(io.BytesIO(image_data)).convert('RGB')
                img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                
                detected_numbers, confidence_scores = self.process_image(img_cv, img['path'])
                
                results[img['path']] = {
                    'numbers': detected_numbers,
                    'confidence_scores': confidence_scores,
                    'photo_id': img.get('id')
                }
                
                logger.info(f"Successfully processed {img['path']} with numbers: {detected_numbers}")
                
            except Exception as e:
                logger.error(f"Error processing {img['path']}: {str(e)}")
                results[img['path']] = {
                    'numbers': [],
                    'confidence_scores': {},
                    'photo_id': img.get('id'),
                    'error': str(e)
                }
        
        return results

