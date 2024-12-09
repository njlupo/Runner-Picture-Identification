# image_router.py
import os
import io
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Set, Tuple, Optional
from collections import defaultdict
from cachetools import TTLCache, LRUCache
import logging
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, storage, firestore
from small_image_processing import BibNumberDetector as SmallImageDetector
from large_image_processing import BibNumberDetector as LargeImageDetector
import argparse
import json
import sys
import traceback

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class BibDetectionRouter:
    def __init__(self, initialize_firebase=True):
        # Setup logging first
        self.logger = logging.getLogger(__name__)
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter(
            '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        ))
        self.logger.addHandler(handler)
        self.logger.setLevel(logging.INFO)
        
        # Initialize core detectors
        self.small_detector = SmallImageDetector()
        self.large_detector = LargeImageDetector()
        self.size_threshold = 100000  # 100KB threshold
        
        # Initialize caches
        self.folder_cache = TTLCache(maxsize=100, ttl=3600)  # 1 hour TTL
        self.processed_cache = LRUCache(maxsize=1000)  # Cache for processed status
        self.BATCH_SIZE = 500
        
        # Initialize Firebase if requested
        if initialize_firebase:
            self.initialize_firebase()

    def initialize_firebase(self):
        """Initialize Firebase with error handling."""
        try:
            if not firebase_admin._apps:
                current_dir = Path(__file__).resolve().parent
                parent_dir = current_dir.parent
                env_path = parent_dir / '.env'
                
                load_dotenv(dotenv_path=env_path)
                
                firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
                firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
                
                cred_path = parent_dir / 'bib-identification-firebase-adminsdk-uphui-70219c093a.json'
                
                if not cred_path.exists():
                    raise FileNotFoundError(f"Firebase credentials not found at {cred_path}")
                    
                cred = credentials.Certificate(str(cred_path))
                firebase_admin.initialize_app(cred, {
                    'projectId': firebase_project_id,
                    'storageBucket': firebase_storage_bucket
                })

            self.bucket = storage.bucket()
            self.db = firestore.client()
            
        except Exception as e:
            self.logger.error(f"Firebase initialization error: {str(e)}", exc_info=True)
            raise

    def get_image_size(self, image_data: bytes) -> int:
        """Get the size of image data in bytes."""
        if isinstance(image_data, (bytes, io.BytesIO)):
            return len(image_data.getvalue()) if isinstance(image_data, io.BytesIO) else len(image_data)
        return 0

    def process_image_batch(self, image_batch: List[Tuple[bytes, str, str]]) -> Dict[str, List[str]]:
        """Process multiple images in batch.
        
        Args:
            image_batch: List of tuples containing (image_data, image_path, photo_id)
        """
        results = {}
        folder_updates = defaultdict(lambda: {'detections': [], 'count': 0})
        
        for image_data, image_path, photo_id in image_batch:
            try:
                # Process image
                image_size = self.get_image_size(image_data)
                image = Image.open(io.BytesIO(image_data)).convert('RGB')
                img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                
                # Route to appropriate detector
                detector = self.large_detector if image_size >= self.size_threshold else self.small_detector
                detected_numbers, confidence_scores = detector.process_image(img_cv, image_path)
                
                results[image_path] = detected_numbers
                
                # Group updates by folder
                folder_name = Path(image_path).parent.name or "root"
                folder_updates[folder_name]['detections'].append({
                    'image_path': image_path,
                    'photo_id': photo_id,  # Include photo_id in the detection data
                    'numbers': detected_numbers,
                    'confidence_scores': confidence_scores
                })
                folder_updates[folder_name]['count'] += 1
                
            except Exception as e:
                self.logger.error(f"Error processing {image_path}: {str(e)}")
                results[image_path] = []
        
        # Batch update Firestore
        if hasattr(self, 'db'):
            self._batch_upload_results(folder_updates)
        
        return results

    def _batch_upload_results(self, folder_updates: Dict[str, Dict]) -> None:
        """Upload detection results in efficient batches."""
        try:
            batch = self.db.batch()
            count = 0
            
            for folder_name, data in folder_updates.items():
                # Update folder document
                folder_ref = self.db.collection('picture_metadata').document(folder_name)
                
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
                    # Use photo_id as document ID if available
                    doc_id = detection.get('photo_id') or self.get_safe_document_id(Path(detection['image_path']).name)
                    doc_ref = folder_ref.collection('images').document(doc_id)
                    
                    metadata = {
                        "image_name": Path(detection['image_path']).name,
                        "storage_path": detection['image_path'],
                        "photo_id": detection.get('photo_id'),  # Include photo_id in metadata
                        "detected_at": datetime.now().isoformat(),
                        "meet_id": folder_name,
                        "detections": [
                            {"bib_number": num, "confidence": detection['confidence_scores'].get(num, 0)}
                            for num in detection['numbers']
                        ],
                        "processed": True
                    }
                    
                    batch.set(doc_ref, metadata)
                    count += 1
                    
                    if count >= self.BATCH_SIZE:
                        batch.commit()
                        batch = self.db.batch()
                        count = 0
            
            if count > 0:
                batch.commit()
                
        except Exception as e:
            self.logger.error(f"Error in batch upload: {str(e)}", exc_info=True)
            raise

    def get_safe_document_id(self, image_path: str) -> str:
        """Convert image path to a safe document ID."""
        return Path(image_path).name.replace('/', '_')

# In BibDetectionRouter class:
    def process_image_batch(self, image_batch: List[Tuple[bytes, str, str]]) -> Dict[str, List[str]]:
        """Process multiple images in batch."""
        results = {}
        folder_updates = defaultdict(lambda: {'detections': [], 'count': 0})
        
        for image_data, image_path, photo_id in image_batch:
            try:
                # Process image
                image_size = self.get_image_size(image_data)
                image = Image.open(io.BytesIO(image_data)).convert('RGB')
                img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                
                # Route to appropriate detector
                detector = self.large_detector if image_size >= self.size_threshold else self.small_detector
                detected_numbers, confidence_scores = detector.process_image(img_cv, image_path)
                
                # Don't print detection results, just add to results dict
                results[image_path] = detected_numbers
                
                # Group updates by folder
                folder_name = Path(image_path).parent.name or "root"
                folder_updates[folder_name]['detections'].append({
                    'image_path': image_path,
                    'photo_id': photo_id,
                    'numbers': detected_numbers,
                    'confidence_scores': confidence_scores
                })
                folder_updates[folder_name]['count'] += 1
                
            except Exception as e:
                self.logger.error(f"Error processing {image_path}: {str(e)}")
                results[image_path] = []
        
        # Batch update Firestore
        if hasattr(self, 'db'):
            self._batch_upload_results(folder_updates)
        
        return results

def process_specific_photos(meet_id: str, photo_paths: List[str], photo_ids: List[str]) -> Dict:
    """Process specific photos and return results.
    
    Args:
        meet_id: Meeting ID
        photo_paths: List of photo paths in storage
        photo_ids: List of photo IDs corresponding to the paths
    """
    try:
        logger.info(f"Processing {len(photo_paths)} photos for meet {meet_id}")
        router = BibDetectionRouter()
        
        if len(photo_paths) != len(photo_ids):
            raise ValueError("Number of photo paths doesn't match number of photo IDs")
        
        # Process images in batches
        batch_size = 50
        results = {}
        
        for i in range(0, len(photo_paths), batch_size):
            batch_paths = photo_paths[i:i + batch_size]
            batch_ids = photo_ids[i:i + batch_size]
            image_batch = []
            
            # Download batch
            for path, photo_id in zip(batch_paths, batch_ids):
                try:
                    logger.info(f"Downloading {path} (ID: {photo_id})")
                    blob = router.bucket.blob(path)
                    image_batch.append((blob.download_as_bytes(), path, photo_id))
                except Exception as e:
                    logger.error(f"Error downloading {path}: {str(e)}")
                    continue
            
            # Process batch
            if image_batch:
                logger.info(f"Processing batch of {len(image_batch)} images")
                batch_results = router.process_image_batch(image_batch)
                results.update(batch_results)
        
        return {
            'success': True,
            'meet_id': meet_id,
            'results': results
        }
        
    except Exception as e:
        logger.error(f"Error processing photos: {str(e)}")
        logger.error(traceback.format_exc())
        return {
            'success': False,
            'error': str(e)
        }

def main():
    parser = argparse.ArgumentParser(description='Process bib detection for uploaded images')
    parser.add_argument('--meet-id', required=False, help='Meeting ID')
    parser.add_argument('--photos', required=False, help='JSON array of photo paths')
    parser.add_argument('--photo-ids', required=False, help='JSON array of photo IDs')
    
    args = parser.parse_args()
    
    try:
        # If specific photos are provided, process them
        if args.meet_id and args.photos:
            logger.info("Starting specific photo processing")
            photo_paths = json.loads(args.photos)
            photo_ids = json.loads(args.photo_ids) if args.photo_ids else [None] * len(photo_paths)
            results = process_specific_photos(args.meet_id, photo_paths, photo_ids)
            
            # Only print the JSON output
            print(json.dumps(results, indent=2))
            sys.exit(0 if results['success'] else 1)
        else:
            logger.error("Required arguments missing")
            sys.exit(1)
            
    except Exception as e:
        logger.error(f"Main function error: {str(e)}")
        logger.error(traceback.format_exc())
        error_result = {
            'success': False,
            'error': str(e)
        }
        print(json.dumps(error_result))
        sys.exit(1)

if __name__ == '__main__':
    main()