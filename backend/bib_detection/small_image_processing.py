import os
import io
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Set, Tuple, Optional
from collections import Counter
from paddleocr import PaddleOCR
import re
import logging
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, storage, firestore
from concurrent.futures import ThreadPoolExecutor, as_completed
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
            det_db_thresh=0.15,
            det_db_box_thresh=0.15,
            rec_model_dir='ch_PP-OCRv3_rec',
            det_limit_side_len=1440,  # Reduced from 2880 for speed
            cpu_threads=4  # Utilize multiple CPU threads
        )
        self.number_frequencies = Counter()
        self.max_workers = 4  # For parallel processing

    def preprocess_image(self, image):
        """Optimized preprocessing pipeline."""
        try:
            # Convert to grayscale
            if len(image.shape) == 3:
                gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            else:
                gray = image

            # Selective preprocessing based on image characteristics
            mean_brightness = np.mean(gray)
            if mean_brightness < 100 or mean_brightness > 200:
                # Apply CLAHE only if needed
                clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))
                gray = clahe.apply(gray)

            # Faster denoising with smaller window
            denoised = cv2.medianBlur(gray, 3)
            
            # Adaptive thresholding with optimized parameters
            thresh = cv2.adaptiveThreshold(
                denoised,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY_INV,
                21,  # Slightly reduced block size
                5
            )
            
            return thresh
            
        except Exception as e:
            logger.error(f"Error in preprocessing: {str(e)}")
            return image

    def validate_bib_number(self, text, confidence):
        """Optimized number validation."""
        try:
            # Quick initial checks
            if not text or len(text) < 3:
                return None
                
            text = text.strip()
            # Simplified regex for speed
            match = re.search(r'\d{3,5}', text)
            if not match:
                return None
                
            number = match.group()
            length = len(number)
            
            # Quick validation with simplified thresholds
            if length in {3, 4, 5} and confidence >= 0.45:
                return number
                
            return None
            
        except Exception as e:
            logger.error(f"Error in number validation: {str(e)}")
            return None

    def _are_numbers_similar(self, num1, num2):
        """Optimized number similarity check."""
        str1, str2 = str(num1), str(num2)
        if abs(len(str1) - len(str2)) > 1:
            return False
        return str1 == str2 or str1 in str2 or str2 in str1

    def _process_version(self, image_version, valid_detections):
        """Optimized version processing."""
        result = self.ocr.ocr(image_version)
        if not result or not result[0]:
            return

        for line in result[0]:
            if not isinstance(line, list) or len(line) < 2:
                continue
                
            text = ''.join(c for c in line[1][0] if c.isdigit())
            confidence = line[1][1]
            
            bib_number = self.validate_bib_number(text, confidence)
            if not bib_number:
                continue

            # Simplified duplicate checking
            if bib_number not in valid_detections or confidence > valid_detections[bib_number]:
                valid_detections[bib_number] = confidence

    def process_single_scale(self, image, scale, valid_detections):
        """Process image at a single scale."""
        if scale != 1.0:
            width = int(image.shape[1] * scale)
            height = int(image.shape[0] * scale)
            resized = cv2.resize(image, (width, height), interpolation=cv2.INTER_LINEAR)
        else:
            resized = image

        self._process_version(resized, valid_detections)

    def process_image(self, image, image_path):
        """Optimized parallel image processing."""
        try:
            valid_detections = {}
            
            # Calculate ROI once
            height, width = image.shape[:2]
            roi_y1, roi_y2 = height//4, 3*height//4
            roi_x1, roi_x2 = width//4, 3*width//4
            
            # Process original image within ROI
            roi_image = image[roi_y1:roi_y2, roi_x1:roi_x2]
            
            # Prepare different versions for parallel processing
            versions = [
                (roi_image, 1.0),
                (roi_image, 1.5),  # Reduced number of scales
                (cv2.convertScaleAbs(roi_image, alpha=1.5, beta=-20), 1.0)  # Simplified contrast adjustment
            ]
            
            # Process versions in parallel
            with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
                futures = []
                for img_version, scale in versions:
                    futures.append(
                        executor.submit(self.process_single_scale, img_version, scale, valid_detections)
                    )
                
                # Wait for all processing to complete
                for future in as_completed(futures):
                    future.result()  # Get results and handle any exceptions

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

    def process_image_batch(self, images: List[Dict]) -> Dict[str, Dict]:
        """Process multiple images in batch."""
        results = {}
        folder_updates = {}
        
        # Process images in parallel
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            future_to_img = {}
            
            for img in images:
                try:
                    image_data = img['data'] if isinstance(img['data'], bytes) else base64.b64decode(img['data'])
                    image = Image.open(io.BytesIO(image_data)).convert('RGB')
                    img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_BGR2BGR)
                    
                    future = executor.submit(
                        self.process_image,
                        img_cv,
                        img['path']
                    )
                    future_to_img[future] = img
                    
                except Exception as e:
                    logger.error(f"Error preparing {img['path']}: {str(e)}")
                    results[img['path']] = {
                        'numbers': [],
                        'confidence_scores': {},
                        'photo_id': img.get('id'),
                        'error': str(e)
                    }
            
            # Collect results
            for future in as_completed(future_to_img):
                img = future_to_img[future]
                try:
                    detected_numbers, confidence_scores = future.result()
                    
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
            self._batch_upload_results(folder_updates)
        
        return results

        """Optimized batch upload to Firestore."""
        try:
            batch = self.db.batch()
            count = 0
            BATCH_SIZE = 500
            
            for folder_name, data in folder_updates.items():
                folder_ref = self.db.collection('picture_metadata').document(folder_name)
                
                # Prepare folder document data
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
                    doc_id = detection.get('photo_id') or Path(detection['image_path']).name
                    doc_ref = folder_ref.collection('images').document(doc_id)
                    
                    metadata = {
                        'image_name': Path(detection['image_path']).name,
                        'storage_path': detection['image_path'],
                        'photo_id': detection.get('photo_id'),
                        'detected_at': folder_time,
                        'meet_id': folder_name,
                        'detections': [
                            {
                                'bib_number': num,
                                'confidence': detection['confidence_scores'].get(num, 0)
                            }
                            for num in detection['numbers']
                        ],
                        'processed': True
                    }
                    
                    batch.set(doc_ref, metadata)
                    count += 1
                    
                    if count >= BATCH_SIZE:
                        batch.commit()
                        batch = self.db.batch()
                        count = 0
            
            if count > 0:
                batch.commit()
                
        except Exception as e:
            logger.error(f"Error in batch upload: {str(e)}", exc_info=True)
            raise