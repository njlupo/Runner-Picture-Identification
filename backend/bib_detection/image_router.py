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





# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)









class BibDetectionRouter:
    def __init__(self, initialize_firebase=True):
        # Setup logging
        self.logger = logging.getLogger(__name__)
        self._setup_logging()
        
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

    def _setup_logging(self):
        """Configure logging with proper formatting."""
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
            handlers=[
                logging.FileHandler('bib_detection.log'),
                logging.StreamHandler()
            ]
        )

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

    def get_safe_document_id(self, image_path: str) -> str:
        """Convert image path to a safe document ID."""
        return image_path.replace('/', '_')

    def batch_check_processed(self, image_paths: List[str]) -> Dict[str, bool]:
        """Check if multiple images are processed in batch."""
        result = {}
        unchecked = []
        
        # Check cache first
        for path in image_paths:
            cache_key = f"processed:{path}"
            if cache_key in self.processed_cache:
                result[path] = self.processed_cache[cache_key]
            else:
                unchecked.append(path)
        
        if not unchecked:
            return result
            
        # Group by folder for efficient querying
        folder_groups = {}
        for path in unchecked:
            folder = Path(path).parent.name or "root"
            if folder not in folder_groups:
                folder_groups[folder] = []
            folder_groups[folder].append(path)
        
        # Batch query each folder
        for folder, paths in folder_groups.items():
            refs = [
                self.db.collection('picture_metadata').document(folder)
                    .collection('images').document(self.get_safe_document_id(Path(p).name))
                for p in paths
            ]
            
            # Get documents in batches of 10 (Firestore limit)
            for i in range(0, len(refs), 10):
                batch_refs = refs[i:i+10]
                docs = self.db.get_all(batch_refs)
                
                for path, doc in zip(paths[i:i+10], docs):
                    is_processed = doc.exists
                    result[path] = is_processed
                    self.processed_cache[f"processed:{path}"] = is_processed
        
        return result

    def list_unprocessed_images(self, folder_name: str) -> List[str]:
        """List all unprocessed images efficiently."""
        try:
            blobs = list(self.bucket.list_blobs(prefix=folder_name + '/'))
            all_images = [blob.name for blob in blobs 
                         if blob.name.lower().endswith(('.jpg', '.png', '.jpeg', '.gif'))]

            if not all_images:
                return []

            # Batch check processed status
            processed_status = self.batch_check_processed(all_images)
            unprocessed = [path for path, processed in processed_status.items() 
                         if not processed]

            self.logger.info(
                f'Found {len(unprocessed)} unprocessed images out of {len(all_images)} '
                f'total images in "{folder_name}"'
            )
            return unprocessed

        except Exception as e:
            self.logger.error(f"Error listing images: {str(e)}", exc_info=True)
            return []

    def process_image_batch(self, image_batch: List[Tuple[bytes, str]]) -> Dict[str, List[str]]:
        """Process multiple images in batch."""
        results = {}
        folder_updates = defaultdict(lambda: {'detections': [], 'count': 0})
        
        for image_data, image_path in image_batch:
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
                    safe_id = self.get_safe_document_id(Path(detection['image_path']).name)
                    doc_ref = folder_ref.collection('images').document(safe_id)
                    
                    metadata = {
                        "image_name": Path(detection['image_path']).name,
                        "storage_path": detection['image_path'],
                        "detected_at": datetime.now().isoformat(),
                        "meet_id": folder_name,
                        "detections": [
                            {"bib_number": num, "confidence": detection['confidence_scores'][num]}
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

    def get_photos_by_bib_numbers(self, bib_numbers: List[str], meet_id: str) -> Dict[str, List[Dict]]:
        """Get photos for multiple bib numbers efficiently."""
        cache_key = f"photos:{meet_id}:{','.join(sorted(bib_numbers))}"
        if cache_key in self.folder_cache:
            return self.folder_cache[cache_key]
        
        try:
            # Query for all matching photos in one request
            photos_query = (self.db.collection('picture_metadata')
                          .document(meet_id)
                          .collection('images')
                          .where('detections.bib_number', 'in', bib_numbers)
                          .stream())
            
            results = defaultdict(list)
            for doc in photos_query:
                photo_data = doc.to_dict()
                for detection in photo_data.get('detections', []):
                    bib_number = str(detection.get('bib_number'))
                    if bib_number in bib_numbers:
                        results[bib_number].append({
                            'photo_id': doc.id,
                            'storage_path': photo_data.get('storage_path'),
                            'confidence': detection.get('confidence'),
                            'detected_at': photo_data.get('detected_at')
                        })
            
            # Cache results
            self.folder_cache[cache_key] = dict(results)
            return dict(results)
            
        except Exception as e:
            self.logger.error(f"Error getting photos: {str(e)}", exc_info=True)
            return {}








# [Keep your existing BibDetectionRouter class as is]

def process_specific_photos(meet_id: str, photo_paths: List[str]) -> Dict:
    """Process specific photos and return results."""
    try:
        logger.info(f"Processing {len(photo_paths)} photos for meet {meet_id}")
        router = BibDetectionRouter()
        
        # Process images in batches
        batch_size = 50
        results = {}
        
        for i in range(0, len(photo_paths), batch_size):
            batch_paths = photo_paths[i:i + batch_size]
            image_batch = []
            
            # Download batch
            for path in batch_paths:
                try:
                    logger.info(f"Downloading {path}")
                    blob = router.bucket.blob(path)
                    image_batch.append((blob.download_as_bytes(), path))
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
    
    args = parser.parse_args()
    
    try:
        # If specific photos are provided, process them
        if args.meet_id and args.photos:
            logger.info("Starting specific photo processing")
            photo_paths = json.loads(args.photos)
            results = process_specific_photos(args.meet_id, photo_paths)
            
            # Ensure we're only printing the JSON output
            print(json.dumps(results, indent=2))
            sys.exit(0 if results['success'] else 1)
        else:
            # If no specific photos provided, run the original process_new_images function
            logger.info("Starting general photo processing")
            process_new_images()
            sys.exit(0)
            
    except Exception as e:
        logger.error(f"Main function error: {str(e)}")
        logger.error(traceback.format_exc())
        print(json.dumps({
            'success': False,
            'error': str(e)
        }))
        sys.exit(1)

if __name__ == '__main__':
    main()