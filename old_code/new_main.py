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
from scipy.ndimage import rotate
import re
import logging
import base64
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, storage, firestore

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class BibNumberDetector:
    def __init__(self, initialize_firebase=True):
        # Initialize Firebase if not already done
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
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.3,
            det_db_box_thresh=0.3
        )
        self.number_frequencies = Counter()

    def get_safe_document_id(self, image_path):
        """Convert image path to a safe document ID."""
        return image_path.replace('/', '_')

    def validate_bib_number(self, text, confidence):
        """Enhanced validation for bib numbers."""
        text = text.strip()
        numbers = re.findall(r'\d+', text)
        
        if numbers:
            number = numbers[0]
            if 3 <= len(number) <= 4:
                required_confidence = 0.85 if len(number) == 3 else 0.75
                if confidence >= required_confidence:
                    return number
        return None

    def process_image(self, image, image_path):
        """Process a single image using rotation-based detection."""
        try:
            img_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            rotations = [0, 90, 180, 270]
            detections = []

            for angle in rotations:
                rotated_img = rotate(img_rgb, -angle, reshape=True) if angle != 0 else img_rgb
                result = self.ocr.ocr(rotated_img)

                if result and len(result) > 0 and result[0] is not None:
                    for line in result[0]:
                        if isinstance(line, list) and len(line) >= 2:
                            text = line[1][0]
                            confidence = line[1][1]

                            bib_number = self.validate_bib_number(text, confidence)
                            if bib_number:
                                detections.append((bib_number, confidence))
                                logger.info(f"Found number {bib_number} with confidence {confidence:.2f}")

            # Process unique detections
            unique_detections = {num: conf for num, conf in detections}
            valid_numbers = set()
            
            # Filter out substrings
            for number, conf in unique_detections.items():
                if not any(number in other or other in number for other in valid_numbers):
                    valid_numbers.add(number)
                    self.number_frequencies[number] += 1

            # Create metadata for Firestore
            folder_name = Path(image_path).parent.name
            metadata = {
                "image_name": Path(image_path).name,
                "folder_name": folder_name,
                "storage_path": image_path,
                "detected_at": datetime.now().isoformat(),
                "meet_id": folder_name,
                "detections": [
                    {
                        "bib_number": num,
                        "confidence": conf
                    }
                    for num, conf in unique_detections.items()
                    if num in valid_numbers
                ],
                "processed": True
            }

            # Upload metadata
            self.upload_metadata_to_firestore(metadata)

            if valid_numbers:
                logger.info(f"Detected bib numbers in {image_path}: {', '.join(valid_numbers)}")
            else:
                logger.info(f"No bib numbers detected in {image_path}")

            return list(valid_numbers), {num: conf for num, conf in unique_detections.items() if num in valid_numbers}

        except Exception as e:
            logger.error(f"Error processing image {image_path}: {str(e)}")
            return [], {}

    def process_image_batch(self, images: List[Dict]) -> Dict[str, Dict]:
        """Process multiple images in batch."""
        results = {}
        folder_updates = {}
        
        for img in images:
            try:
                # Process image
                image_data = img['data'] if isinstance(img['data'], bytes) else base64.b64decode(img['data'])
                image = Image.open(io.BytesIO(image_data)).convert('RGB')
                img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_BGR2BGR)
                
                detected_numbers, confidence_scores = self.process_image(
                    img_cv, 
                    img['path']
                )
                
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

    def _batch_upload_results(self, folder_updates: Dict[str, Dict]) -> None:
        """Upload detection results to Firestore in batches."""
        try:
            batch = self.db.batch()
            count = 0
            BATCH_SIZE = 500
            
            for folder_name, data in folder_updates.items():
                folder_ref = self.db.collection('picture_metadata').document(folder_name)
                
                # Update folder document
                if not folder_ref.get().exists:
                    batch.set(folder_ref, {
                        'folder_name': folder_name,
                        'created_at': datetime.now().isoformat(),
                        'last_updated': datetime.now().isoformat(),
                        'processed_images': data['count']
                    })
                else:
                    batch.update(folder_ref, {
                        'last_updated': datetime.now().isoformat(),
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
                        'detected_at': datetime.now().isoformat(),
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

    def upload_metadata_to_firestore(self, metadata):
        """Upload metadata to Firestore."""
        try:
            safe_id = self.get_safe_document_id(metadata['storage_path'])
            document_ref = self.db.collection('picture_metadata').document(safe_id)
            document_ref.set(metadata)
            logger.info(f"Uploaded metadata for {metadata['image_name']}")
        except Exception as e:
            logger.error(f"Failed to upload metadata to Firestore: {str(e)}")