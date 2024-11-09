import os
import io
from PIL import Image
import numpy as np
import cv2
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
from pathlib import Path
import re
from collections import Counter
import json
from datetime import datetime
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, storage, firestore

class BibNumberDetector:
    def __init__(self):
        # Initialize Firebase if not already done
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
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.3,
            det_db_box_thresh=0.3
        )
        self.number_frequencies = Counter()

    def get_safe_document_id(self, image_path):
        """Convert image path to a safe document ID by replacing '/' with '_'."""
        return image_path.replace('/', '_')

    def is_image_processed(self, image_path):
        """Check if an image has already been processed."""
        try:
            # Use safe document ID
            safe_id = self.get_safe_document_id(image_path)
            doc_ref = self.db.collection('picture_metadata').document(safe_id)
            doc = doc_ref.get()
            return doc.exists
        except Exception as e:
            print(f"Error checking if image is processed: {str(e)}")
            return False

    def list_unprocessed_images(self, folder_name):
        """List all unprocessed image files in the specified folder."""
        try:
            # Get all images in the folder
            blobs = self.bucket.list_blobs(prefix=folder_name + '/')
            all_images = [blob.name for blob in blobs if blob.name.lower().endswith(('.jpg', '.png', '.jpeg', '.gif'))]

            # Filter for unprocessed images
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

    def process_image(self, image, image_name):
        """Process a single image and return detected bib numbers."""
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
                                print(f"Found number {bib_number} with confidence {confidence:.2f}")

            unique_detections = {num: conf for num, conf in detections}
            valid_numbers = set()
            for number, conf in unique_detections.items():
                if not any(number in other or other in number for other in valid_numbers):
                    valid_numbers.add(number)
                    self.number_frequencies[number] += 1

            # Get folder name from image path
            folder_name = Path(image_name).parent.name
            
            # Create metadata for Firestore
            metadata = {
                "image_name": Path(image_name).name,  # Just the filename
                "folder_name": folder_name,           # Store the folder name
                "storage_path": image_name,           # Full storage path
                "detected_at": datetime.now().isoformat(),
                "meet_id": folder_name,              # Assuming folder name is meet ID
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

            # Upload metadata to Firestore using safe document ID
            self.upload_metadata_to_firestore(metadata)

            if valid_numbers:
                print(f"Detected bib numbers in {image_name}: {', '.join(valid_numbers)}")
            else:
                print(f"No bib numbers detected in {image_name}")

            return list(valid_numbers)

        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return []

    def validate_bib_number(self, text, confidence):
        """Enhanced validation for bib numbers with substring and frequency checks."""
        text = text.strip()
        numbers = re.findall(r'\d+', text)
        
        if numbers:
            number = numbers[0]
            if 3 <= len(number) <= 4:
                required_confidence = 0.85 if len(number) == 3 else 0.75
                if confidence >= required_confidence:
                    return number
        return None

    def upload_metadata_to_firestore(self, metadata):
        """Upload metadata to the Firestore 'picture_metadata' collection."""
        try:
            # Use safe document ID based on full storage path
            safe_id = self.get_safe_document_id(metadata['storage_path'])
            document_ref = self.db.collection('picture_metadata').document(safe_id)
            document_ref.set(metadata)
            print(f"Uploaded metadata for {metadata['image_name']}")
        except Exception as e:
            print(f"Failed to upload metadata to Firestore: {str(e)}")

def process_new_images(folder_names=None):
    """Process new images from specified folders or all folders if none specified."""
    detector = BibNumberDetector()
    
    try:
        if not folder_names:
            # If no folders specified, list all folders in the bucket
            all_blobs = detector.bucket.list_blobs()
            folders = set()
            for blob in all_blobs:
                if '/' in blob.name:  # Only include paths with folders
                    folder = blob.name.split('/')[0]
                    if folder:
                        folders.add(folder)
            folder_names = list(folders)

        total_processed = 0
        
        for folder_name in folder_names:
            print(f"\nProcessing folder: {folder_name}")
            
            # Get list of unprocessed images
            unprocessed_images = detector.list_unprocessed_images(folder_name)
            
            if not unprocessed_images:
                print(f"No new images to process in {folder_name}")
                continue
            
            # Process each unprocessed image
            for image_path in unprocessed_images:
                try:
                    print(f"\nProcessing: {image_path}")
                    
                    # Download and process image
                    blob = detector.bucket.blob(image_path)
                    image_data = blob.download_as_bytes()
                    image = Image.open(io.BytesIO(image_data)).convert('RGB')
                    img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                    
                    detector.process_image(img_cv, image_path)
                    total_processed += 1
                    
                except Exception as e:
                    print(f"Error processing {image_path}: {str(e)}")
                    continue
        
        print(f"\nProcessing complete. Processed {total_processed} new images.")
        
    except Exception as e:
        print(f"Error in process_new_images: {str(e)}")

if __name__ == '__main__':
    # Example usage:
    # Process specific folders:
    # process_new_images(['folder1', 'folder2'])
    
    # Or process all folders:
    process_new_images()