import os
import io
from PIL import Image
import numpy as np
import cv2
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















class RaceBibDetector(BibNumberDetector):
    def __init__(self):
        super().__init__()
        # Configure OCR specifically for race bibs
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.2,  # Lower threshold for outdoor conditions
            det_db_box_thresh=0.2,
            rec_model_dir='ch_PP-OCRv3_rec',  # Using more accurate recognition model
            det_limit_side_len=2880  # Handle higher resolution images
        )

    def _process_ocr_results(self, result, valid_detections):
        """Process OCR results and update valid_detections"""
        if result and len(result) > 0 and result[0] is not None:
            for line in result[0]:
                if isinstance(line, list) and len(line) >= 2:
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    bib_number = self.validate_race_bib(text, confidence)
                    if bib_number:
                        if (bib_number not in valid_detections or 
                            confidence > valid_detections[bib_number]):
                            valid_detections[bib_number] = confidence

    def _post_process_detections(self, valid_detections):
        """Post-process to remove duplicates and validate detections"""
        final_detections = {}
        sorted_numbers = sorted(valid_detections.items(), 
                             key=lambda x: (len(x[0]), -x[1]))
        
        for number, confidence in sorted_numbers:
            is_unique = True
            for existing in list(final_detections.keys()):
                if (number in existing or existing in number) and number != existing:
                    if confidence > final_detections[existing] + 0.1:
                        del final_detections[existing]
                    else:
                        is_unique = False
                    break
            
            if is_unique:
                final_detections[number] = confidence
        
        return final_detections

    def preprocess_race_image(self, image):
        """Specialized preprocessing for race photos"""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Enhance contrast for outdoor lighting
            clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))
            enhanced = clahe.apply(gray)
            
            # Sharpen the image to make numbers clearer
            kernel = np.array([[-1,-1,-1],
                             [-1, 9,-1],
                             [-1,-1,-1]])
            sharpened = cv2.filter2D(enhanced, -1, kernel)
            
            # Adaptive thresholding with parameters tuned for race bibs
            thresh = cv2.adaptiveThreshold(
                sharpened,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY_INV,
                15,  # Larger block size for outdoor conditions
                4
            )
            
            return thresh
            
        except Exception as e:
            print(f"Error in race image preprocessing: {str(e)}")
            return image

    def detect_runners(self, image):
        """Detect potential runner regions in the image"""
        try:
            # Create HOG descriptor for human detection
            hog = cv2.HOGDescriptor()
            hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
            
            # Detect people in the image
            boxes, weights = hog.detectMultiScale(
                image, 
                winStride=(4, 4),
                padding=(8, 8),
                scale=1.05,
                useMeanshiftGrouping=True
            )
            
            # Expand boxes to include bib area
            expanded_boxes = []
            for (x, y, w, h) in boxes:
                # Expand box width and height to better capture bib area
                expanded_x = max(0, x - int(w * 0.2))
                expanded_y = max(0, y + int(h * 0.2))  # Move down to chest area
                expanded_w = int(w * 1.4)
                expanded_h = int(h * 0.4)  # Focus on torso region
                expanded_boxes.append((expanded_x, expanded_y, expanded_w, expanded_h))
                
            return expanded_boxes
            
        except Exception as e:
            print(f"Error in runner detection: {str(e)}")
            return []

    def validate_race_bib(self, text, confidence):
        """Validate bib numbers with race-specific rules"""
        try:
            text = text.strip()
            # Look for 3-5 digit numbers (common in races)
            numbers = re.findall(r'\d{3,5}', text)
            
            if numbers:
                number = numbers[0]
                # Adjust confidence thresholds based on number length
                if len(number) == 5:
                    required_confidence = 0.60  # Lower threshold for 5-digit bibs
                elif len(number) == 4:
                    required_confidence = 0.65
                elif len(number) == 3:
                    required_confidence = 0.70
                else:
                    return None
                    
                if all(c.isdigit() for c in number) and confidence >= required_confidence:
                    return number
                        
            return None
        except Exception as e:
            print(f"Error in race bib validation: {str(e)}")
            return None

    def process_image(self, image, image_name):
        """Process race images with runner detection"""
        try:
            valid_detections = {}
            
            # Detect runner regions first
            runner_boxes = self.detect_runners(image)
            
            # Process full image first for any clear numbers
            rgb_version = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            result = self.ocr.ocr(rgb_version)
            self._process_ocr_results(result, valid_detections)
            
            # Process each runner region
            for box in runner_boxes:
                x, y, w, h = box
                runner_region = image[y:y+h, x:x+w]
                
                # Skip if region is too small
                if runner_region.shape[0] < 20 or runner_region.shape[1] < 20:
                    continue
                
                # Process the runner region
                preprocessed = self.preprocess_race_image(runner_region)
                result = self.ocr.ocr(preprocessed)
                self._process_ocr_results(result, valid_detections)
                
                # Try with contrast adjustment
                contrast = cv2.convertScaleAbs(runner_region, alpha=1.5, beta=10)
                result = self.ocr.ocr(contrast)
                self._process_ocr_results(result, valid_detections)
            
            # Process full image with preprocessing as well
            full_preprocessed = self.preprocess_race_image(image)
            result = self.ocr.ocr(full_preprocessed)
            self._process_ocr_results(result, valid_detections)
            
            # Post-process to remove duplicates
            final_detections = self._post_process_detections(valid_detections)
            
            # Save and return results
            if final_detections:
                detections_list = [(num, conf) for num, conf in final_detections.items()]
                print(f"Detected race bibs in {image_name}:")
                for num, conf in detections_list:
                    print(f"  Bib #{num} (confidence: {conf:.2f})")
                self.save_detection(image_name, detections_list)
                return list(final_detections.keys())
            
            print(f"No valid race bibs detected in {image_name}")
            self.save_detection(image_name, [])
            return []
            
        except Exception as e:
            print(f"Error processing race image {image_name}: {str(e)}")
            return []

def process_race_images(folder_names=None):
    """Process race images with enhanced detection"""
    detector = RaceBibDetector()
    
    try:
        if not folder_names:
            all_blobs = detector.bucket.list_blobs()
            folders = {
                blob.name.split('/')[0] 
                for blob in all_blobs 
                if '/' in blob.name
            }
            folder_names = list(folders)

        print("Starting race photo processing...")
        
        for folder_name in folder_names:
            print(f"\nProcessing race folder: {folder_name}")
            unprocessed_images = detector.list_unprocessed_images(folder_name)
            
            for image_path in unprocessed_images:
                try:
                    print(f"\nProcessing race photo: {image_path}")
                    blob = detector.bucket.blob(image_path)
                    image_data = blob.download_as_bytes()
                    image = Image.open(io.BytesIO(image_data)).convert('RGB')
                    img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
                    
                    detected_numbers = detector.process_image(img_cv, image_path)
                    
                except Exception as e:
                    print(f"Error processing {image_path}: {str(e)}")
                    continue

    except Exception as e:
        print(f"Error in process_race_images: {str(e)}")

if __name__ == '__main__':
    process_race_images()