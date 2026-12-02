import numpy as np
from pathlib import Path
import cv2
from paddleocr import PaddleOCR
import re
from collections import Counter
import math

class BibNumberDetector:
    def __init__(self):
        # Initialize OCR with optimized settings
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.15,
            det_db_box_thresh=0.15,
            rec_model_dir=str(Path(__file__).resolve().parent / 'ch_PP-OCRv3_rec'),
            det_limit_side_len=2880,
            use_gpu=False
        )
        self.number_frequencies = Counter()
        
        # Define common bib number patterns
        self.number_patterns = [
            r'\b\d{4}\b',     # Exactly 4 digits
            r'\b\d{5}\b',     # Exactly 5 digits
            r'\b[A-Z]\d{3}\b' # Letter followed by 3 digits
        ]

    def auto_canny(self, image, sigma=0.33):
        """Automatically determine optimal Canny edge detection parameters."""
        median = np.median(image)
        lower = int(max(0, (1.0 - sigma) * median))
        upper = int(min(255, (1.0 + sigma) * median))
        return cv2.Canny(image, lower, upper)

    def enhance_contrast(self, image):
        """Enhanced contrast adjustment with multiple techniques."""
        # Convert to LAB color space
        lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        
        # Apply CLAHE to L channel
        clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))
        cl = clahe.apply(l)
        
        # Merge channels
        limg = cv2.merge((cl,a,b))
        
        # Convert back to BGR
        enhanced = cv2.cvtColor(limg, cv2.COLOR_LAB2BGR)
        return enhanced

    def detect_text_regions(self, image):
        """Detect potential text regions using morphological operations."""
        # Convert to grayscale
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        # Get edges
        edges = self.auto_canny(gray)
        
        # Dilate to connect edge components
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (15,3))
        dilated = cv2.dilate(edges, kernel, iterations=2)
        
        # Find contours
        contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        # Filter contours based on aspect ratio and area
        regions = []
        for contour in contours:
            x, y, w, h = cv2.boundingRect(contour)
            aspect_ratio = float(w) / h
            area = w * h
            if 1.5 <= aspect_ratio <= 4.0 and area > 500:  # Adjusted for bib numbers
                regions.append((x, y, w, h))
        
        return regions

    def remove_background(self, image):
        """Remove complex backgrounds using adaptive thresholding."""
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (7, 7), 0)
        
        # Local adaptive thresholding
        binary = cv2.adaptiveThreshold(
            blurred, 255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY_INV, 15, 5
        )
        
        # Noise removal
        kernel = np.ones((3,3), np.uint8)
        denoised = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)
        
        return denoised

    def preprocess_image(self, image):
        """Enhanced preprocessing pipeline."""
        try:
            # Enhance contrast
            enhanced = self.enhance_contrast(image)
            
            # Remove background
            cleaned = self.remove_background(enhanced)
            
            # Denoise
            denoised = cv2.fastNlMeansDenoising(cleaned, None, 10, 7, 21)
            
            return denoised
            
        except Exception as e:
            print(f"Error in preprocessing: {str(e)}")
            return image

    def validate_bib_number(self, text, confidence):
        """Enhanced number validation with multiple patterns."""
        try:
            text = text.strip()
            
            # Check against all number patterns
            for pattern in self.number_patterns:
                matches = re.findall(pattern, text)
                if matches:
                    number = matches[0]
                    # Adjust confidence threshold based on pattern
                    if len(number) == 5:
                        required_confidence = 0.80
                    else:
                        required_confidence = 0.85
                        
                    if confidence >= required_confidence:
                        return number
            
            return None
            
        except Exception as e:
            print(f"Error in number validation: {str(e)}")
            return None

    def _are_numbers_similar(self, num1, num2):
        """Enhanced number similarity check."""
        str1, str2 = str(num1), str(num2)
        
        if abs(len(str1) - len(str2)) > 1:
            return False
        
        # Check for digit rotation errors (e.g., 6/9, 2/5)
        rotatable_pairs = [('6', '9'), ('2', '5')]
        
        differences = 0
        if len(str1) == len(str2):
            for c1, c2 in zip(str1, str2):
                if c1 != c2:
                    # Check if this could be a rotation error
                    is_rotation_error = any(
                        (c1 in pair and c2 in pair) 
                        for pair in rotatable_pairs
                    )
                    if not is_rotation_error:
                        differences += 1
            return differences <= 1
        
        return False

    def _process_region(self, image, region, valid_detections):
        """Process a single region of the image."""
        x, y, w, h = region
        roi = image[y:y+h, x:x+w]
        
        # Process both original and preprocessed versions
        self._process_version(roi, valid_detections)
        
        preprocessed = self.preprocess_image(roi)
        self._process_version(preprocessed, valid_detections)

    def _process_version(self, image_version, valid_detections):
        """Process a single version of the image or region."""
        result = self.ocr.ocr(image_version)
        if result and len(result) > 0 and result[0] is not None:
            for line in result[0]:
                if isinstance(line, list) and len(line) >= 2:
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    # Clean text
                    text = ''.join(c for c in text if c.isdigit() or c.isspace() or c.isalpha())
                    bib_number = self.validate_bib_number(text, confidence)
                    
                    if bib_number:
                        should_add = True
                        numbers_to_remove = []
                        
                        for existing_number in list(valid_detections):
                            if self._are_numbers_similar(bib_number, existing_number):
                                if confidence > valid_detections[existing_number]:
                                    numbers_to_remove.append(existing_number)
                                else:
                                    should_add = False
                                    break
                        
                        for num in numbers_to_remove:
                            del valid_detections[num]
                        
                        if should_add:
                            valid_detections[bib_number] = confidence

    def process_image(self, image, image_name=""):
        """Enhanced main processing pipeline."""
        try:
            valid_detections = {}
            
            # Detect potential text regions
            regions = self.detect_text_regions(image)
            
            # If no regions detected, process the whole image
            if not regions:
                regions = [(0, 0, image.shape[1], image.shape[0])]
            
            # Process each region
            for region in regions:
                self._process_region(image, region, valid_detections)
            
            # Process different scales only if few or no detections
            if len(valid_detections) < 2:
                scales = [0.75, 1.25]
                for scale in scales:
                    width = int(image.shape[1] * scale)
                    height = int(image.shape[0] * scale)
                    if width > 0 and height > 0:
                        resized = cv2.resize(image, (width, height))
                        resized_regions = self.detect_text_regions(resized)
                        
                        if not resized_regions:
                            resized_regions = [(0, 0, width, height)]
                        
                        for region in resized_regions:
                            self._process_region(resized, region, valid_detections)

            detected_numbers = list(valid_detections.keys())
            if detected_numbers:
                print(f"Detected bib numbers in {image_name}: {', '.join(detected_numbers)}")
            else:
                print(f"No bib numbers detected in {image_name}")

            return detected_numbers, valid_detections

        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return [], {}

    def visualize_detections(self, image, detections, regions=None):
        """Enhanced visualization with region highlighting."""
        vis_image = image.copy()
        
        # Draw regions if available
        if regions:
            for x, y, w, h in regions:
                cv2.rectangle(vis_image, (x, y), (x+w, y+h), (0, 255, 0), 2)
        
        # Draw detected numbers
        font = cv2.FONT_HERSHEY_SIMPLEX
        y_offset = 30
        for number, confidence in detections.items():
            text = f"{number} ({confidence:.2f})"
            cv2.putText(vis_image, text, (10, y_offset), 
                       font, 1, (0, 0, 255), 2)
            y_offset += 30
        
        return vis_image

def main():
    detector = BibNumberDetector()
    
    image_path = "path_to_your_image.jpg"
    image = cv2.imread(image_path)
    
    if image is not None:
        # Detect text regions
        regions = detector.detect_text_regions(image)
        
        # Get detections
        detected_numbers, confidences = detector.process_image(image, image_path)
        
        # Visualize results
        result_image = detector.visualize_detections(image, confidences, regions)
        
        # Display or save
        cv2.imshow("Detections", result_image)
        cv2.waitKey(0)
        cv2.destroyAllWindows()
        
        cv2.imwrite("result.jpg", result_image)
    else:
        print(f"Error: Could not load image from {image_path}")

if __name__ == "__main__":
    main()