import os
import io
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Tuple, Optional
from collections import Counter
from paddleocr import PaddleOCR
import re
import logging
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, storage, firestore
from concurrent.futures import ThreadPoolExecutor
import base64

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class BibNumberDetector:
    def __init__(self, initialize_firebase=True):
        # Initialize Firebase if requested
        if initialize_firebase:
            if not firebase_admin._apps:
                load_dotenv()
                firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
                firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
                cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
                firebase_admin.initialize_app(cred, {
                    'projectId': firebase_project_id,
                    'storageBucket': firebase_storage_bucket
                })

            self.bucket = storage.bucket()
            self.db = firestore.client()
            
        # Initialize OCR with optimized parameters
        self.ocr = PaddleOCR(
            use_angle_cls=False,  # Disable angle detection for speed
            lang='en',
            show_log=False,
            det_db_thresh=0.2,    # Increased for better detection
            det_db_box_thresh=0.2,
            rec_model_dir='ch_PP-OCRv3_rec',
            det_limit_side_len=960,  # Optimized for speed and accuracy
            cpu_threads=2  # Optimized for single image processing
        )
        
        # Pre-compile regex patterns
        self.number_pattern = re.compile(r'\d{3,5}')
        self.min_confidence = 0.45
        self.roi_padding = 0.1  # 10% padding around detected regions
        self.max_workers = 4  # For batch processing

    def preprocess_image(self, image: np.ndarray) -> np.ndarray:
        """Enhanced preprocessing with adaptive application."""
        # Convert to grayscale if needed
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
            
        # Analyze image characteristics
        brightness = np.mean(gray)
        contrast = np.std(gray)
        
        # Adaptive preprocessing pipeline
        if brightness < 100 or brightness > 200:
            # Apply CLAHE for poor lighting conditions
            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
            gray = clahe.apply(gray)
            
        if contrast < 40:
            # Enhance contrast for low contrast images
            gray = cv2.convertScaleAbs(gray, alpha=1.3, beta=0)
            
        # Optimized denoising
        denoised = cv2.fastNlMeansDenoising(
            gray,
            h=10,  # Reduced strength
            templateWindowSize=7,
            searchWindowSize=21
        )
        
        return denoised

    def detect_roi(self, image: np.ndarray) -> List[Tuple[int, int, int, int]]:
        """Detect regions of interest using contour analysis."""
        # Create binary image
        _, binary = cv2.threshold(image, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        # Find contours
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        rois = []
        height, width = image.shape[:2]
        min_area = (height * width) * 0.001  # Minimum 0.1% of image area
        
        for contour in contours:
            area = cv2.contourArea(contour)
            if area > min_area:
                x, y, w, h = cv2.boundingRect(contour)
                # Add padding
                pad_x = int(w * self.roi_padding)
                pad_y = int(h * self.roi_padding)
                x1 = max(0, x - pad_x)
                y1 = max(0, y - pad_y)
                x2 = min(width, x + w + pad_x)
                y2 = min(height, y + h + pad_y)
                rois.append((x1, y1, x2, y2))
                
        return rois

    def validate_number(self, text: str, confidence: float) -> Optional[str]:
        """Optimized number validation."""
        if not text or confidence < self.min_confidence:
            return None
            
        match = self.number_pattern.search(text)
        if not match:
            return None
            
        number = match.group()
        if 3 <= len(number) <= 5:
            return number
            
        return None

    def process_single_image(self, image: np.ndarray, image_path: str = "") -> Tuple[List[str], Dict[str, float]]:
        """Process single image with optimized pipeline."""
        try:
            # Preprocess image
            processed = self.preprocess_image(image)
            
            # Detect ROIs
            rois = self.detect_roi(processed)
            
            valid_detections = {}
            for x1, y1, x2, y2 in rois:
                # Extract ROI
                roi = image[y1:y2, x1:x2]
                
                # Process ROI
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
            
            # Sort by confidence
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

    def process_image(self, image: np.ndarray, image_path: str = "") -> Tuple[List[str], Dict[str, float]]:
        """Main processing method - handles both single and batch modes."""
        return self.process_single_image(image, image_path)

    def _batch_upload_results(self, folder_updates: Dict[str, Dict]) -> None:
        """Update existing photo documents with detection results."""
        try:
            batch = self.db.batch()
            count = 0
            BATCH_SIZE = 500
            
            for folder_name, data in folder_updates.items():
                folder_ref = self.db.collection('picture_metadata').document(folder_name)
                
                # Update folder metadata
                folder_time = datetime.now().isoformat()
                folder_exists = folder_ref.get().exists
                
                if not folder_exists:
                    batch.set(folder_ref, {
                        'folder_name': folder_name,
                        'created_at': folder_time,
                        'last_updated': folder_time,
                        'processed_images': data['count']
                    })
                else:
                    batch.update(folder_ref, {
                        'last_updated': folder_time,
                        'processed_images': firestore.Increment(data['count'])
                    })
                count += 1
                
                # Process detections
                for detection in data['detections']:
                    if not detection.get('photo_id'):
                        logger.warning(f"No photo_id for {detection['image_path']}, skipping update")
                        continue
                        
                    doc_ref = folder_ref.collection('images').document(detection['photo_id'])
                    
                    # Update document with detection results
                    metadata = {
                        'image_name': Path(detection['image_path']).name,
                        'storage_path': detection['image_path'],
                        'detected_at': folder_time,
                        'meet_id': folder_name,
                        'detections': [
                            {
                                'bib_number': num,
                                'confidence': detection['confidence_scores'].get(num, 1.0)
                            }
                            for num in detection['numbers']
                        ],
                        'processed': True
                    }
                    
                    try:
                        batch.set(doc_ref, metadata)
                        count += 1
                    except Exception as e:
                        logger.error(f"Error setting document {detection['photo_id']}: {str(e)}")
                        continue
                    
                    if count >= BATCH_SIZE:
                        batch.commit()
                        batch = self.db.batch()
                        count = 0
            
            if count > 0:
                batch.commit()
                
        except Exception as e:
            logger.error(f"Error in batch upload: {str(e)}", exc_info=True)
            raise

    def process_image_batch(self, images: List[Dict]) -> Dict[str, Dict]:
        """Process multiple images in optimized batch."""
        results = {}
        folder_updates = {}
        
        # Process each image
        for img in images:
            try:
                # Process image
                image_data = base64.b64decode(img['data']) if isinstance(img['data'], str) else img['data']
                image = Image.open(io.BytesIO(image_data)).convert('RGB')
                img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                
                detected_numbers, confidence_scores = self.process_image(img_cv, img['path'])
                
                # Group updates by folder
                folder_name = Path(img['path']).parent.name
                if folder_name not in folder_updates:
                    folder_updates[folder_name] = {
                        'detections': [],
                        'count': 0
                    }
                
                folder_updates[folder_name]['detections'].append({
                    'image_path': img['path'],
                    'photo_id': img.get('id'),
                    'numbers': detected_numbers,
                    'confidence_scores': confidence_scores
                })
                folder_updates[folder_name]['count'] += 1
                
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
        
        # Batch update Firestore
        if hasattr(self, 'db'):
            try:
                self._batch_upload_results(folder_updates)
                logger.info("Successfully completed Firestore updates")
            except Exception as e:
                logger.error(f"Error updating Firestore: {str(e)}")
        
        return results