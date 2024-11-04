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
import traceback

# Load Firebase configuration from .env file
load_dotenv()

# Get Firebase configurations from environment variables
firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')

# Update the path to your service account key
cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")

# Initialize the Firebase Admin SDK if not already initialized
try:
    firebase_admin.get_app()
except ValueError:
    firebase_admin.initialize_app(cred, {
        'projectId': firebase_project_id,
        'storageBucket': firebase_storage_bucket
    })

# Access the storage bucket and firestore
bucket = storage.bucket()
db = firestore.client()

class BibNumberDetector:
    def __init__(self):
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.3,
            det_db_box_thresh=0.3
        )
        self.number_frequencies = Counter()
        self.results_dir = Path('./results2')
        self.results_dir.mkdir(exist_ok=True)
        self.meet_id_cache = {}  # Cache for folder name to meet ID mapping

    def get_meet_id_for_folder(self, folder_name):
        """Get the meet ID for a given folder name from Firestore."""
        # Check cache first
        if folder_name in self.meet_id_cache:
            return self.meet_id_cache[folder_name]

        try:
            # Query the meet_data_collection for documents where picture_folder matches
            query = db.collection('meet_data_collection')\
                .where('picture_folder.picture_folder_name', '==', folder_name)\
                .limit(1)\
                .get()

            # Get the first matching document
            docs = list(query)
            if docs:
                meet_id = docs[0].id
                self.meet_id_cache[folder_name] = meet_id
                print(f"Found meet ID {meet_id} for folder {folder_name}")
                return meet_id

            print(f"Warning: No meet ID found for folder {folder_name}")
            self.meet_id_cache[folder_name] = None
            return None

        except Exception as e:
            print(f"Error getting meet ID for folder {folder_name}: {str(e)}")
            print(traceback.format_exc())
            return None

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

    def save_locally(self, metadata, folder_name, image_name):
        """Save metadata in JSON format in the results2 folder."""
        folder_path = self.results_dir / folder_name
        folder_path.mkdir(exist_ok=True)
        
        base_name = Path(image_name).stem
        metadata_path = folder_path / f"{base_name}_results.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=4)
        print(f"Saved results locally to {metadata_path}")

    def save_to_firestore(self, metadata, folder_name, image_name):
        """Save detection results to Firestore picture_metadata collection."""
        try:
            # Create a sanitized document ID without slashes
            doc_id = f"{folder_name}_{Path(image_name).stem}".replace('/', '_').replace('.', '_')
            
            # Get meet ID for the folder
            meet_id = self.get_meet_id_for_folder(folder_name)
            
            # Add additional metadata
            metadata.update({
                "folder_name": folder_name,
                "storage_path": f"{folder_name}/{image_name}",
                "meet_id": folder_name,  #meet_ID is not meet id
                "detected_at": datetime.now().isoformat(),
                "last_updated": datetime.now().isoformat()
            })
            
            # Save to Firestore using the sanitized document ID
            doc_ref = db.collection('picture_metadata').document(doc_id)
            doc_ref.set(metadata, merge=True)
            
            print(f"Saved metadata to Firestore with ID: {doc_id}")
            if meet_id:
                print(f"Associated with meet ID: {meet_id}")
                
        except Exception as e:
            print(f"Error saving to Firestore: {str(e)}")
            print(traceback.format_exc())

    def process_image(self, image, folder_name, image_name):
        """Process a single image and return detected bib numbers."""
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

        # Create metadata
        metadata = {
            "image_name": image_name,
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "detections": [
                {
                    "bib_number": num,  # Changed from "bib" to "bib_number"
                    "confidence": float(conf)  # Ensure confidence is float
                }
                for num, conf in unique_detections.items()
                if num in valid_numbers
            ]
        }

        # Save results both locally and to Firestore
        self.save_locally(metadata, folder_name, image_name)
        self.save_to_firestore(metadata, folder_name, image_name)

        if valid_numbers:
            print(f"Detected bib numbers in {image_name}: {', '.join(valid_numbers)}")
        else:
            print(f"No bib numbers detected in {image_name}")

        return list(valid_numbers)

def list_all_folders():
    """List all folders in Firebase Storage."""
    try:
        # Get all blobs
        blobs = bucket.list_blobs()
        
        # Extract unique folder names
        folders = set()
        for blob in blobs:
            # Get the folder name (first part of path)
            folder = blob.name.split('/')[0]
            if folder:
                folders.add(folder)
        
        return sorted(list(folders))
    except Exception as e:
        print(f"Error listing folders: {str(e)}")
        print(traceback.format_exc())
        return []

def list_images_in_folder(folder_name):
    """List all image files in the specified folder in Firebase Storage."""
    try:
        blobs = bucket.list_blobs(prefix=folder_name + '/')
        return [blob.name for blob in blobs if blob.name.lower().endswith(('.jpg', '.jpeg', '.png'))]
    except Exception as e:
        print(f"Error listing images in folder '{folder_name}': {str(e)}")
        print(traceback.format_exc())
        return []

def download_image_from_firebase(blob_name):
    """Download an image from Firebase Storage."""
    try:
        blob = bucket.blob(blob_name)
        image_data = blob.download_as_bytes()
        return Image.open(io.BytesIO(image_data)).convert('RGB')
    except Exception as e:
        print(f"Error downloading image '{blob_name}': {str(e)}")
        print(traceback.format_exc())
        raise

def main():
    detector = BibNumberDetector()
    
    print(f"Connecting to Firebase Storage bucket: {bucket.name}")
    
    # Get all folders
    folders = list_all_folders()
    if not folders:
        print("No folders found in storage.")
        return
    
    print(f"Found {len(folders)} folders to process:")
    for folder in folders:
        print(f"- {folder}")
    
    # Process each folder
    for folder_name in folders:
        print(f"\nProcessing folder: {folder_name}")
        
        # Get meet ID for the folder
        meet_id = detector.get_meet_id_for_folder(folder_name)
        if meet_id:
            print(f"Found meet ID: {meet_id}")
        else:
            print(f"Warning: No meet ID found for folder {folder_name}")
        
        # Get all images in the folder
        image_files = list_images_in_folder(folder_name)
        
        if not image_files:
            print(f"No images found in folder: {folder_name}")
            continue
        
        print(f"Found {len(image_files)} images to process in {folder_name}")
        
        # Process each image in the folder
        for image_file in image_files:
            try:
                print(f"\nProcessing: {image_file}")
                image = download_image_from_firebase(image_file)
                img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                detector.process_image(img_cv, folder_name, Path(image_file).name)
            except Exception as e:
                print(f"Error processing {image_file}: {str(e)}")
                print(traceback.format_exc())
                continue

    print("\nProcessing complete!")

if __name__ == '__main__':
    main()