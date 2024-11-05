import os
import io
from PIL import Image
import numpy as np
import cv2
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
from pathlib import Path
import re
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
        # Initialize cache for processed images
        self._processed_cache = {}
        
    def preprocess_image(self, image):
        """Efficient image preprocessing for number detection."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Apply adaptive histogram equalization
            clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))
            enhanced = clahe.apply(gray)
            
            # Apply bilateral filter
            denoised = cv2.bilateralFilter(enhanced, 11, 85, 85)
            
            # Apply adaptive thresholding
            thresh = cv2.adaptiveThreshold(
                denoised,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY_INV,
                13,
                2
            )
            
            return thresh
            
        except Exception as e:
            print(f"Error in preprocessing: {str(e)}")
            return image

    def get_safe_document_id(self, image_path):
        """Convert image path to a safe document ID."""
        return image_path.replace('/', '_')

    def is_image_processed(self, image_path):
        """Check if image is processed with caching."""
        try:
            # Check cache first
            if image_path in self._processed_cache:
                return self._processed_cache[image_path]
                
            safe_id = self.get_safe_document_id(image_path)
            doc_ref = self.db.collection('picture_metadata').document(safe_id)
            doc = doc_ref.get()
            
            is_processed = doc.exists
            self._processed_cache[image_path] = is_processed
            
            return is_processed
            
        except Exception as e:
            print(f"Error checking if image is processed: {str(e)}")
            return False

    def validate_bib_number(self, text, confidence):
        """Validate bib numbers with support for 3-5 digits."""
        try:
            text = text.strip()
            numbers = re.findall(r'\d{3,5}', text)
            
            if numbers:
                number = numbers[0]
                # Adjust confidence thresholds based on number length
                if len(number) == 5:
                    required_confidence = 0.65
                elif len(number) == 4:
                    required_confidence = 0.70
                elif len(number) == 3:
                    required_confidence = 0.80
                else:
                    return None
                    
                if all(c.isdigit() for c in number) and confidence >= required_confidence:
                    return number
                        
            return None
        except Exception as e:
            print(f"Error in number validation: {str(e)}")
            return None

    def save_detection(self, image_name, detections):
        """Save detection results to Firestore."""
        try:
            folder_name = Path(image_name).parent.name
            
            metadata = {
                "image_name": Path(image_name).name,
                "folder_name": folder_name,
                "storage_path": image_name,
                "detected_at": datetime.now().isoformat(),
                "meet_id": folder_name,
                "detections": [
                    {
                        "bib_number": num,
                        "confidence": conf
                    }
                    for num, conf in detections
                ],
                "processed": True,
                "processing_version": "5.0"  # Updated version number
            }

            safe_id = self.get_safe_document_id(image_name)
            self.db.collection('picture_metadata').document(safe_id).set(metadata)
            self._processed_cache[image_name] = True
            print(f"Saved metadata for {image_name}")

        except Exception as e:
            print(f"Failed to save detection metadata: {str(e)}")

    def process_image(self, image, image_name):
        """Optimized image processing that detects multiple bib numbers."""
        try:
            # Track all high confidence detections
            valid_detections = {}  # number -> confidence
            
            # Process original RGB version first
            rgb_version = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            result = self.ocr.ocr(rgb_version)
            
            if result and len(result) > 0 and result[0] is not None:
                for line in result[0]:
                    if isinstance(line, list) and len(line) >= 2:
                        text = line[1][0]
                        confidence = line[1][1]
                        
                        bib_number = self.validate_bib_number(text, confidence)
                        if bib_number:
                            valid_detections[bib_number] = confidence

            # Only continue if we haven't found enough high confidence numbers
            if len(valid_detections) < 2 or max(valid_detections.values()) < 0.85:
                preprocessed = self.preprocess_image(image)
                result = self.ocr.ocr(preprocessed)
                
                if result and len(result) > 0 and result[0] is not None:
                    for line in result[0]:
                        if isinstance(line, list) and len(line) >= 2:
                            text = line[1][0]
                            confidence = line[1][1]
                            
                            bib_number = self.validate_bib_number(text, confidence)
                            if bib_number:
                                # Keep highest confidence for each number
                                if (bib_number not in valid_detections or 
                                    confidence > valid_detections[bib_number]):
                                    valid_detections[bib_number] = confidence

            # Try contrast version if still need more numbers
            if len(valid_detections) < 2 or max(valid_detections.values()) < 0.75:
                contrast = cv2.convertScaleAbs(image, alpha=1.5, beta=10)
                result = self.ocr.ocr(contrast)
                
                if result and len(result) > 0 and result[0] is not None:
                    for line in result[0]:
                        if isinstance(line, list) and len(line) >= 2:
                            text = line[1][0]
                            confidence = line[1][1]
                            
                            bib_number = self.validate_bib_number(text, confidence)
                            if bib_number:
                                if (bib_number not in valid_detections or 
                                    confidence > valid_detections[bib_number]):
                                    valid_detections[bib_number] = confidence

            # Post-process to remove likely duplicates or contained numbers
            final_detections = {}
            sorted_numbers = sorted(valid_detections.items(), 
                                 key=lambda x: (len(x[0]), -x[1]))  # Sort by length then -confidence
            
            for number, confidence in sorted_numbers:
                # Check if this number is unique (not contained in or containing others)
                is_unique = True
                for existing in final_detections:
                    if (number in existing or existing in number) and number != existing:
                        # If confidence is significantly higher, replace the existing one
                        if confidence > final_detections[existing] + 0.1:
                            del final_detections[existing]
                        else:
                            is_unique = False
                        break
                
                if is_unique:
                    final_detections[number] = confidence

            if final_detections:
                detections_list = [(num, conf) for num, conf in final_detections.items()]
                print(f"Detected numbers in {image_name}:")
                for num, conf in detections_list:
                    print(f"  {num} (confidence: {conf:.2f})")
                self.save_detection(image_name, detections_list)
                return list(final_detections.keys())
            
            print(f"No valid bib numbers detected in {image_name}")
            self.save_detection(image_name, [])
            return []

        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return []

    def list_unprocessed_images(self, folder_name):
        """List unprocessed images in folder."""
        try:
            blobs = self.bucket.list_blobs(prefix=folder_name + '/')
            all_images = [blob.name for blob in blobs if blob.name.lower().endswith(('.jpg', '.png', '.jpeg', '.gif'))]
            
            unprocessed_images = [
                img for img in all_images 
                if not self.is_image_processed(img)
            ]
            
            print(f'Found {len(unprocessed_images)} unprocessed images out of {len(all_images)} total images in "{folder_name}"')
            return unprocessed_images

        except Exception as e:
            print(f"Error listing images in folder '{folder_name}': {str(e)}")
            return []

def process_new_images(folder_names=None):
    """Process new images with optimized flow."""
    detector = BibNumberDetector()
    
    try:
        if not folder_names:
            # List all folders in bucket
            all_blobs = detector.bucket.list_blobs()
            folders = {
                blob.name.split('/')[0] 
                for blob in all_blobs 
                if '/' in blob.name
            }
            folder_names = list(folders)

        total_processed = 0
        total_numbers_detected = 0
        
        for folder_name in folder_names:
            print(f"\nProcessing folder: {folder_name}")
            
            unprocessed_images = detector.list_unprocessed_images(folder_name)
            
            if not unprocessed_images:
                print(f"No new images to process in {folder_name}")
                continue
            
            folder_numbers_detected = 0
            
            for image_path in unprocessed_images:
                try:
                    print(f"\nProcessing: {image_path}")
                    
                    # Download and process image
                    blob = detector.bucket.blob(image_path)
                    image_data = blob.download_as_bytes()
                    image = Image.open(io.BytesIO(image_data)).convert('RGB')
                    img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                    
                    detected_numbers = detector.process_image(img_cv, image_path)
                    total_processed += 1
                    folder_numbers_detected += len(detected_numbers)
                    
                except Exception as e:
                    print(f"Error processing {image_path}: {str(e)}")
                    continue
            
            print(f"\nCompleted folder {folder_name}:")
            print(f"Processed {len(unprocessed_images)} images")
            print(f"Detected {folder_numbers_detected} bib numbers")
            total_numbers_detected += folder_numbers_detected
        
        print(f"\nProcessing complete:")
        print(f"Processed {total_processed} images")
        print(f"Detected {total_numbers_detected} total bib numbers")
        
    except Exception as e:
        print(f"Error in process_new_images: {str(e)}")

if __name__ == '__main__':
    process_new_images()