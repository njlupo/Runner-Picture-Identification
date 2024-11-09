# image_router.py
import os
import io
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from datetime import datetime
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, storage, firestore
from small_image_processing import BibNumberDetector as SmallImageDetector
from large_image_processing import BibNumberDetector as LargeImageDetector

class BibDetectionRouter:
    def __init__(self, initialize_firebase=True):
        # Initialize core detectors
        self.small_detector = SmallImageDetector()
        self.large_detector = LargeImageDetector()
        self.size_threshold = 100000  # 100KB threshold
        
        # Initialize Firebase if requested
        if initialize_firebase:
            self.initialize_firebase()

    def initialize_firebase(self):  # Changed from _initialize_firebase to initialize_firebase
        """Initialize Firebase if not already done."""
        try:
            if not firebase_admin._apps:
                # Get parent directory path for .env
                current_dir = Path(__file__).resolve().parent
                parent_dir = current_dir.parent
                env_path = parent_dir / '.env'
                
                # Load .env from parent directory
                load_dotenv(dotenv_path=env_path)
                
                firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
                firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
                
                # Look for Firebase credentials in parent directory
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
            print(f"Error initializing Firebase: {str(e)}")
            print("Make sure .env and Firebase credentials are in the correct location:")
            print(f"Expected .env path: {env_path}")
            print(f"Expected credentials path: {cred_path}")
            raise

    def get_image_size(self, image_data):
        """Get the size of image data in bytes."""
        if isinstance(image_data, (bytes, io.BytesIO)):
            return len(image_data.getvalue()) if isinstance(image_data, io.BytesIO) else len(image_data)
        return 0

    def get_safe_document_id(self, image_path):
        """Convert image path to a safe document ID."""
        return image_path.replace('/', '_')

    def list_unprocessed_images(self, folder_name):
        """List all unprocessed image files in the specified folder."""
        try:
            blobs = self.bucket.list_blobs(prefix=folder_name + '/')
            all_images = [blob.name for blob in blobs if blob.name.lower().endswith(('.jpg', '.png', '.jpeg', '.gif'))]

            unprocessed_images = []
            for image_path in all_images:
                if not self.is_image_processed(image_path):
                    unprocessed_images.append(image_path)
                    print(f'Found unprocessed image: {image_path}')

            print(f'Found {len(unprocessed_images)} unprocessed images out of {len(all_images)} total images in "{folder_name}"')
            return unprocessed_images

        except Exception as e:
            print(f"Error listing images in folder '{folder_name}': {str(e)}")
            return []

    def process_image(self, image_data, image_path):
        """Route the image to appropriate detector based on size."""
        try:
            # Get image size
            image_size = self.get_image_size(image_data)
            print(f"Image size: {image_size} bytes")

            # Convert image data to cv2 format
            image = Image.open(io.BytesIO(image_data)).convert('RGB')
            img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)

            # Route to appropriate detector
            if image_size >= self.size_threshold:
                print(f"Using large image detector for {image_path}")
                detected_numbers, confidence_scores = self.large_detector.process_image(img_cv, image_path)
            else:
                print(f"Using small image detector for {image_path}")
                detected_numbers, confidence_scores = self.small_detector.process_image(img_cv, image_path)

            # Create and upload metadata if Firebase is initialized
            if hasattr(self, 'db'):
                self.upload_detection_results(image_path, detected_numbers, confidence_scores)

            return detected_numbers

        except Exception as e:
            print(f"Error in router processing image {image_path}: {str(e)}")
            return []

# image_router.py
    def upload_detection_results(self, image_path, detected_numbers, confidence_scores):
        """Upload detection results to Firestore using subcollections."""
        try:
            folder_name = Path(image_path).parent.name
            if not folder_name:  # If image is in root
                folder_name = "root"
            
            metadata = {
                "image_name": Path(image_path).name,
                "storage_path": image_path,
                "detected_at": datetime.now().isoformat(),
                "meet_id": folder_name,
                "detections": [
                    {
                        "bib_number": num,
                        "confidence": confidence_scores[num]
                    }
                    for num in detected_numbers
                ],
                "processed": True
            }

            # Create reference to the subcollection
            safe_id = self.get_safe_document_id(Path(image_path).name)  # Use just the filename for the document ID
            doc_ref = self.db.collection('picture_metadata').document(folder_name)\
                         .collection('images').document(safe_id)
            
            # Add folder summary document if it doesn't exist
            folder_ref = self.db.collection('picture_metadata').document(folder_name)
            if not folder_ref.get().exists:
                folder_ref.set({
                    'folder_name': folder_name,
                    'created_at': datetime.now().isoformat(),
                    'last_updated': datetime.now().isoformat(),
                    'total_images': 0,
                    'processed_images': 0
                })

            # Update folder statistics
            folder_ref.update({
                'last_updated': datetime.now().isoformat(),
                'processed_images': firestore.Increment(1)
            })

            # Set the image metadata in the subcollection
            doc_ref.set(metadata)
            print(f"Uploaded metadata for {metadata['image_name']} to folder {folder_name}")

        except Exception as e:
            print(f"Failed to upload metadata to Firestore: {str(e)}")

    def is_image_processed(self, image_path):
        """Check if an image has already been processed using subcollections."""
        try:
            folder_name = Path(image_path).parent.name
            if not folder_name:  # If image is in root
                folder_name = "root"
                
            safe_id = self.get_safe_document_id(Path(image_path).name)  # Use just the filename
            doc_ref = self.db.collection('picture_metadata').document(folder_name)\
                         .collection('images').document(safe_id)
            doc = doc_ref.get()
            return doc.exists
        except Exception as e:
            print(f"Error checking if image is processed: {str(e)}")
            return False




def process_new_images(folder_names=None):
    """Process new images using the router."""
    router = BibDetectionRouter()
    
    try:
        if not folder_names:
            all_blobs = router.bucket.list_blobs()
            folders = set()
            for blob in all_blobs:
                if '/' in blob.name:
                    folder = blob.name.split('/')[0]
                    if folder:
                        folders.add(folder)
            folder_names = list(folders)

        total_processed = 0
        
        for folder_name in folder_names:
            print(f"\nProcessing folder: {folder_name}")
            
            unprocessed_images = router.list_unprocessed_images(folder_name)
            
            if not unprocessed_images:
                print(f"No new images to process in {folder_name}")
                continue
            
            for image_path in unprocessed_images:
                try:
                    print(f"\nProcessing: {image_path}")
                    
                    blob = router.bucket.blob(image_path)
                    image_data = blob.download_as_bytes()
                    
                    router.process_image(image_data, image_path)
                    total_processed += 1
                    
                except Exception as e:
                    print(f"Error processing {image_path}: {str(e)}")
                    continue
        
        print(f"\nProcessing complete. Processed {total_processed} new images.")
        
    except Exception as e:
        print(f"Error in process_new_images: {str(e)}")

if __name__ == '__main__':
    process_new_images()