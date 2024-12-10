import cv2
import numpy as np
from PIL import Image
from paddleocr import PaddleOCR
import re

class LocalBibNumberDetector:
    def __init__(self):
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.15,    # Further lowered for better detection
            det_db_box_thresh=0.15, # Further lowered for better detection
            rec_model_dir='ch_PP-OCRv3_rec',  # Specify newer model
            det_limit_side_len=2880  # Increased max detection size
        )
        
    def preprocess_image(self, image):
        """Enhanced preprocessing specifically for race bib numbers."""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            
            # Enhance contrast with CLAHE
            clahe = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8,8))
            enhanced = clahe.apply(gray)
            
            # Apply unsharp masking for better edge definition
            gaussian = cv2.GaussianBlur(enhanced, (0, 0), 2.0)
            unsharp = cv2.addWeighted(enhanced, 2.0, gaussian, -1.0, 0)
            
            # Bilateral filter to preserve edges while reducing noise
            denoised = cv2.bilateralFilter(unsharp, 9, 75, 75)
            
            # Local adaptive thresholding
            thresh = cv2.adaptiveThreshold(
                denoised,
                255,
                cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY_INV,
                25,  # Increased block size
                5    # Adjusted constant
            )
            
            # Morphological operations to clean up the image
            kernel = np.ones((2,2), np.uint8)
            cleaned = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
            
            return cleaned
            
        except Exception as e:
            print(f"Error in preprocessing: {str(e)}")
            return image

    def validate_bib_number(self, text, confidence):
        """Validate bib numbers with race-specific rules."""
        try:
            text = text.strip()
            # Look for 4-5 digit numbers (typical for race bibs)
            numbers = re.findall(r'\d{3,5}', text)
            
            if numbers:
                number = numbers[0]
                # More permissive confidence thresholds
                if len(number) == 5:
                    required_confidence = 0.45  # Lowered threshold
                elif len(number) == 4:
                    required_confidence = 0.50  # Lowered threshold
                elif len(number) == 3:
                    required_confidence = 0.50  # Lowered threshold

                else:
                    return None
                    
                if all(c.isdigit() for c in number) and confidence >= required_confidence:
                    return number
                        
            return None
        except Exception as e:
            print(f"Error in number validation: {str(e)}")
            return None

    def process_image(self, image_path):
        """Process race photo with multiple enhancement attempts."""
        try:
            # Read image
            image = cv2.imread(image_path)
            if image is None:
                raise ValueError(f"Could not read image at {image_path}")

            valid_detections = {}
            
            # Create ROI mask focusing on typical bib locations
            height, width = image.shape[:2]
            roi_mask = np.zeros((height, width), dtype=np.uint8)
            roi_mask[height//4:3*height//4, width//4:3*width//4] = 255
            
            # Process original image
            rgb_version = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            result = self.ocr.ocr(rgb_version)
            self._process_result(result, valid_detections)
            
            # Try preprocessed version
            preprocessed = self.preprocess_image(image)
            preprocessed = cv2.bitwise_and(preprocessed, preprocessed, mask=roi_mask)
            result = self.ocr.ocr(preprocessed)
            self._process_result(result, valid_detections)
            
            # Try with increased contrast
            contrast = cv2.convertScaleAbs(image, alpha=2.0, beta=-50)
            result = self.ocr.ocr(contrast)
            self._process_result(result, valid_detections)
            
            # Try with multiple scales
            scales = [0.75, 1.25, 1.5, 2.0]
            for scale in scales:
                width = int(image.shape[1] * scale)
                height = int(image.shape[0] * scale)
                resized = cv2.resize(image, (width, height))
                result = self.ocr.ocr(resized)
                self._process_result(result, valid_detections)
                
                # Also try preprocessed version at this scale
                resized_prep = cv2.resize(preprocessed, (width, height))
                result = self.ocr.ocr(resized_prep)
                self._process_result(result, valid_detections)

            # Print results
            if valid_detections:
                print("\nDetected bib numbers:")
                for number, confidence in valid_detections.items():
                    print(f"Bib Number: {number} (Confidence: {confidence:.2f})")
                return list(valid_detections.keys())
            else:
                print("\nNo valid bib numbers detected")
                return []

        except Exception as e:
            print(f"Error processing image: {str(e)}")
            return []
                
    def _process_result(self, result, valid_detections):
        """Helper method to process OCR results with duplicate prevention."""
        if result and len(result) > 0 and result[0] is not None:
            for line in result[0]:
                if isinstance(line, list) and len(line) >= 2:
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    # Additional preprocessing for text
                    text = ''.join(filter(lambda x: x.isdigit() or x.isspace(), text))
                    
                    bib_number = self.validate_bib_number(text, confidence)
                    if bib_number:
                        # Check for similar numbers to prevent duplicates
                        should_add = True
                        numbers_to_remove = []
                        
                        for existing_number in valid_detections:
                            # Check if numbers are too similar
                            if (self._are_numbers_similar(bib_number, existing_number) or 
                                self._is_subset(bib_number, existing_number)):
                                # Keep the one with higher confidence
                                if confidence > valid_detections[existing_number]:
                                    numbers_to_remove.append(existing_number)
                                else:
                                    should_add = False
                                    break
                        
                        # Remove any numbers that should be replaced
                        for num in numbers_to_remove:
                            del valid_detections[num]
                        
                        # Add the new number if it passed all checks
                        if should_add:
                            valid_detections[bib_number] = confidence

    def _are_numbers_similar(self, num1, num2):
        """Check if two numbers are similar (e.g., off by one digit)."""
        # Convert to strings for comparison
        str1, str2 = str(num1), str(num2)
        
        # If lengths are different by more than 1, not similar
        if abs(len(str1) - len(str2)) > 1:
            return False
        
        # Check for numbers that are off by one digit
        if len(str1) == len(str2):
            differences = sum(1 for a, b in zip(str1, str2) if a != b)
            return differences <= 1
        
        return False

    def _is_subset(self, num1, num2):
        """Check if one number is contained within another."""
        return str(num1) in str(num2) or str(num2) in str(num1)


def main():
    # Replace with your image path
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\PhotoTest\test11.JPG"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\PhotoTest\15642.jpg"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\PhotoTest\12756.jpg"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\frontend\public\images\9.jpg"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\frontend\public\images\1.jpg"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\frontend\public\images\2.jpg"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\frontend\public\images\3.jpg"
    image_path = r"C:\Users\nlupo\Runner-Picture-Identification\frontend\public\images\15.jpg"
    # image_path = r"C:\Users\nlupo\Runner-Picture-Identification\frontend\public\images\16.jpg"
    


    
    detector = LocalBibNumberDetector()
    detected_numbers = detector.process_image(image_path)

if __name__ == "__main__":
    main()







