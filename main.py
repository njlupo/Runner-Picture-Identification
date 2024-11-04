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
from google.cloud.firestore import SERVER_TIMESTAMP

# Load Firebase configuration from .env file
load_dotenv()

# Get Firebase configurations from environment variables
firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')

# Update the path to your service account key
cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")

# Initialize the Firebase Admin SDK
firebase_admin.initialize_app(cred, {
    'projectId': firebase_project_id,
    'storageBucket': firebase_storage_bucket
})

# Access the storage bucket and initialize Firestore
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
        self.processed_images = []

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

    def get_image_metadata(self, image_path, image):
        """Get detailed metadata about the image."""
        try:
            return {
                'width': image.width,
                'height': image.height,
                'format': image.format,
                'mode': image.mode,
                'size_bytes': bucket.blob(image_path).size,
                'content_type': bucket.blob(image_path).content_type,
                'storage_path': image_path,
                'created_at': SERVER_TIMESTAMP
            }
        except Exception as e:
            print(f"Error getting image metadata: {str(e)}")
            return {
                'storage_path': image_path,
                'created_at': SERVER_TIMESTAMP,
                'error': str(e)
            }

    def get_user_confirmed_date(self, default_date):
        """Prompt the user to confirm or change the date."""
        user_input = input(f"The date of the photos is {default_date}. Is this correct? (y/n): ").strip().lower()
        if user_input == 'y':
            return default_date
        else:
            new_date = input("Please enter the correct date (YYYY-MM-DD): ").strip()
            return new_date

    def update_firestore_metadata(self, image_path, image, detections, confirmed_date):
        """Update the picture_metadata collection with image and detection information."""
        try:
            # Get basic image metadata
            metadata = self.get_image_metadata(image_path, image)
            
            # Add detection results
            metadata.update({
                'detections': [
                    {
                        'bib_number': detection['bib'],
                        'confidence': detection['confidence'],
                        'detected_at': datetime.now().isoformat()
                    }
                    for detection in detections
                ],
                'total_detections': len(detections),
                'has_detections': len(detections) > 0,
                'processing_timestamp': datetime.now().isoformat(),
                'last_updated': SERVER_TIMESTAMP,
                'date': confirmed_date  # Include the confirmed date
            })

            # Create a document reference using the image name as the document ID
            doc_id = Path(image_path).stem
            doc_ref = db.collection('picture_metadata').document(doc_id)
            
            # Update or create the document
            doc_ref.set(metadata, merge=True)
            print(f"Updated metadata in Firestore for {doc_id}")
            
            # Add to processed images list
            self.processed_images.append({
                'path': image_path,
                'detections': len(detections),
                'bib_numbers': [d['bib'] for d in detections]
            })
            
        except Exception as e:
            print(f"Error updating Firestore metadata: {str(e)}")

    def save_locally(self, metadata, image_name):
        """Save metadata in JSON format in the results2 folder."""
        base_name = Path(image_name).stem
        metadata_path = self.results_dir / f"{base_name}_results.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=4)
        print(f"Saved results locally to {metadata_path}")

    def process_image(self, image, image_name, original_pil_image):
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

        # Create metadata for detections
        detection_metadata = [
            {
                "bib": num,
                "confidence": float(conf)
            }
            for num, conf in unique_detections.items()
            if num in valid_numbers
        ]

        return detection_metadata, valid_numbers

def list_images_in_firebase_folder(folder_name):
    """List all image files in the specified folder in Firebase Storage."""
    try:
        blobs = bucket.list_blobs(prefix=folder_name + '/')
        image_files = [blob.name for blob in blobs if blob.name.endswith(('.jpg', '.png', '.JPG'))]

        if not image_files:
            print('No image files found in the folder.')
        else:
            print(f'Found {len(image_files)} image files in "{folder_name}":')
            for image_file in image_files:
                print(f'Image: {image_file}')

        return image_files
    except Exception as e:
        print(f"Error listing images in folder '{folder_name}': {str(e)}")
        return []

def download_image_from_firebase(blob_name):
    """Download an image from Firebase Storage."""
    try:
        blob = bucket.blob(blob_name)
        image_data = blob.download_as_bytes()
        return Image.open(io.BytesIO(image_data))
    except Exception as e:
        print(f"Error downloading image '{blob_name}': {str(e)}")
        raise

def main():
    folder_name = 'coaches_invite_indoor_2020'
    print(f"Connecting to Firebase Storage bucket: {bucket.name}")
    
    image_files = list_images_in_firebase_folder(folder_name)

    if not image_files:
        print("No images to process.")
        return

    detector = BibNumberDetector()
    all_detections = []
    all_valid_numbers = set()
    date_to_check = datetime.now().date().isoformat()  # Default date for confirmation

    for image_file in image_files:
        try:
            print(f"Downloading {image_file}")
            pil_image = download_image_from_firebase(image_file)
            # Convert to RGB for processing while keeping original for metadata
            rgb_pil_image = pil_image.convert('RGB')
            img_cv = cv2.cvtColor(np.array(rgb_pil_image), cv2.COLOR_RGB2BGR)
            
            detection_metadata, valid_numbers = detector.process_image(img_cv, image_file, pil_image)
            all_detections.extend(detection_metadata)
            all_valid_numbers.update(valid_numbers)
            
        except Exception as e:
            print(f"Error processing {image_file}: {str(e)}")
            continue

    # Confirm the date for all processed images
    if all_detections:
        confirmed_date = detector.get_user_confirmed_date(date_to_check)

        # Update Firestore for all processed images with the confirmed date
        for image_file in image_files:
            detector.update_firestore_metadata(image_file, pil_image, all_detections, confirmed_date)

    if all_valid_numbers:
        print(f"Detected bib numbers across all images: {', '.join(all_valid_numbers)}")
    else:
        print("No bib numbers detected in any images.")

if __name__ == '__main__':
    main()
