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
            det_db_thresh=0.15,    # Using more sensitive detection from driveTest2
            det_db_box_thresh=0.15, 
            rec_model_dir='ch_PP-OCRv3_rec',
            det_limit_side_len=2880
        )
        self.number_frequencies = Counter()

    def preprocess_image(self, image):
        """Enhanced preprocessing from driveTest2."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Enhance contrast with CLAHE
            clahe = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8,8))
            enhanced = clahe.apply(gray)
            
            # Apply unsharp masking
            gaussian = cv2.GaussianBlur(enhanced, (0, 0), 2.0)
            unsharp = cv2.addWeighted(enhanced, 2.0, gaussian, -1.0, 0)
            
            # Bilateral filter
            denoised = cv2.bilateralFilter(unsharp, 9, 75, 75)
            
            # Local adaptive thresholding
            thresh = cv2.adaptiveThreshold(
                denoised,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY_INV,
                25,
                5
            )
            
            # Morphological operations
            kernel = np.ones((2,2), np.uint8)
            cleaned = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
            
            return cleaned
            
        except Exception as e:
            print(f"Error in preprocessing: {str(e)}")
            return image

    def get_safe_document_id(self, image_path):
        """Convert image path to a safe document ID."""
        return image_path.replace('/', '_')

    def is_image_processed(self, image_path):
        """Check if an image has already been processed."""
        try:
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

    def validate_bib_number(self, text, confidence):
        """Enhanced bib number validation from driveTest2."""
        try:
            text = text.strip()
            numbers = re.findall(r'\d{4,5}', text)
            
            if numbers:
                number = numbers[0]
                if len(number) == 5:
                    required_confidence = 0.80
                elif len(number) == 4:
                    required_confidence = 0.90
                else:
                    return None
                    
                if all(c.isdigit() for c in number) and confidence >= required_confidence:
                    return number
                        
            return None
        except Exception as e:
            print(f"Error in number validation: {str(e)}")
            return None

    def _are_numbers_similar(self, num1, num2):
        """Check if two numbers are similar."""
        str1, str2 = str(num1), str(num2)
        
        if abs(len(str1) - len(str2)) > 1:
            return False
        
        if len(str1) == len(str2):
            differences = sum(1 for a, b in zip(str1, str2) if a != b)
            return differences <= 1
        
        return False

    def _is_subset(self, num1, num2):
        """Check if one number is contained within another."""
        return str(num1) in str(num2) or str(num2) in str(num1)

    def process_image(self, image, image_name):
        """Enhanced image processing combining both approaches."""
        try:
            valid_detections = {}
            
            # Create ROI mask
            height, width = image.shape[:2]
            roi_mask = np.zeros((height, width), dtype=np.uint8)
            roi_mask[height//4:3*height//4, width//4:3*width//4] = 255
            
            # Process original image
            rgb_version = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            self._process_version(rgb_version, valid_detections)
            
            # Process preprocessed version
            preprocessed = self.preprocess_image(image)
            preprocessed = cv2.bitwise_and(preprocessed, preprocessed, mask=roi_mask)
            self._process_version(preprocessed, valid_detections)
            
            # Try with increased contrast
            contrast = cv2.convertScaleAbs(image, alpha=2.0, beta=-50)
            self._process_version(contrast, valid_detections)
            
            # Try multiple scales
            scales = [0.75, 1.25, 1.5, 2.0]
            for scale in scales:
                width = int(image.shape[1] * scale)
                height = int(image.shape[0] * scale)
                resized = cv2.resize(image, (width, height))
                self._process_version(resized, valid_detections)
                
                resized_prep = cv2.resize(preprocessed, (width, height))
                self._process_version(resized_prep, valid_detections)

            # Create metadata for Firestore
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
                    for num, conf in valid_detections.items()
                ],
                "processed": True
            }

            # Upload metadata to Firestore
            self.upload_metadata_to_firestore(metadata)

            if valid_detections:
                print(f"Detected bib numbers in {image_name}: {', '.join(valid_detections.keys())}")
            else:
                print(f"No bib numbers detected in {image_name}")

            return list(valid_detections.keys())

        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return []

    # def _process_version(self, image_version, valid_detections):
    #     """Helper method to process a single version of the image."""
    #     result = self.ocr.ocr(image_version)
    #     if result and len(result) > 0 and result[0] is not None:
    #         for line in result[0]:
    #             if isinstance(line, list) and len(line) >= 2:
    #                 text = line[1][0]
    #                 confidence = line[1][1]
                    
    #                 text = ''.join(filter(lambda x: x.isdigit() or x.isspace(), text))
                    
    #                 bib_number = self.validate_bib_number(text, confidence)
    #                 if bib_number:
    #                     should_add = True
    #                     numbers_to_remove = []
                        
    #                     for existing_number in valid_detections:
    #                         if (self._are_numbers_similar(bib_number, existing_number) or 
    #                             self._is_subset(bib_number, existing_number)):
    #                             if confidence > valid_detections[existing_number]:
                                    
    #                                 numbers_to_remove.append(existing_number)
    #                             else:
    #                                 should_add = False
    #                                 break
                        
    #                     for num in numbers_to_remove:
    #                         del valid_detections[num]
                        
    #                     if should_add:
    #                         valid_detections[bib_number] = confidence


    def _process_version(self, image_version, valid_detections):
        """Helper method to process a single version of the image."""
        result = self.ocr.ocr(image_version)
        if result and len(result) > 0 and result[0] is not None:
            for line in result[0]:
                if isinstance(line, list) and len(line) >= 2:
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    # Filter to only keep digits and spaces
                    text = ''.join(filter(lambda x: x.isdigit() or x.isspace(), text))
                    
                    # Validate the bib number and ensure it's valid
                    bib_number = self.validate_bib_number(text, confidence)
                    if bib_number:
                        should_add = True
                        numbers_to_remove = []
                        
                        for existing_number in list(valid_detections):
                            if (self._are_numbers_similar(bib_number, existing_number) or 
                                self._is_subset(bib_number, existing_number)):
                                
                                # Check which number is shorter and remove it
                                if len(bib_number) > len(existing_number):
                                    numbers_to_remove.append(existing_number)
                                elif len(bib_number) < len(existing_number):
                                    should_add = False
                                    break
                                else:  # If equal in length, remove based on confidence
                                    if confidence > valid_detections[existing_number]:
                                        numbers_to_remove.append(existing_number)
                                    else:
                                        should_add = False
                                        break
                        
                        # Remove the numbers marked for removal
                        for num in numbers_to_remove:
                            del valid_detections[num]
                        
                        if should_add:
                            valid_detections[bib_number] = confidence



    def upload_metadata_to_firestore(self, metadata):
        """Upload metadata to Firestore."""
        try:
            safe_id = self.get_safe_document_id(metadata['storage_path'])
            document_ref = self.db.collection('picture_metadata').document(safe_id)
            document_ref.set(metadata)
            print(f"Uploaded metadata for {metadata['image_name']}")
        except Exception as e:
            print(f"Failed to upload metadata to Firestore: {str(e)}")

def process_new_images(folder_names=None):
    """Process new images from specified folders or all folders."""
    detector = BibNumberDetector()
    
    try:
        if not folder_names:
            all_blobs = detector.bucket.list_blobs()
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
            
            unprocessed_images = detector.list_unprocessed_images(folder_name)
            
            if not unprocessed_images:
                print(f"No new images to process in {folder_name}")
                continue
            
            for image_path in unprocessed_images:
                try:
                    print(f"\nProcessing: {image_path}")
                    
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