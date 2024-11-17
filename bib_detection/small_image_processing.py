# main2.py - Core detector for small images
import numpy as np
import cv2
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
import re
from collections import Counter

class BibNumberDetector:
    def __init__(self):
        # Initialize OCR with settings optimized for small images
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.3,
            det_db_box_thresh=0.3,
            det_limit_side_len=960  # Limit for small images
        )
        self.number_frequencies = Counter()

    def validate_bib_number(self, text, confidence):
        """Validate bib numbers with optimized parameters for small images."""
        try:
            text = text.strip()
            numbers = re.findall(r'\d{3,4}', text)  # Only look for 3-4 digit numbers
            
            if numbers:
                number = numbers[0]
                if len(number) == 3:
                    required_confidence = 0.85
                elif len(number) == 4:
                    required_confidence = 0.75
                else:
                    return None
                    
                if confidence >= required_confidence:
                    return number
                        
            return None
        except Exception as e:
            print(f"Error in number validation: {str(e)}")
            return None

    def process_image(self, image, image_name=""):
        """Process a single image optimized for small images."""
        try:
            img_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            rotations = [0, 90, 180, 270]  # Check all rotations for small images
            valid_detections = {}

            # Process each rotation
            for angle in rotations:
                rotated_img = rotate(img_rgb, -angle, reshape=True) if angle != 0 else img_rgb
                result = self.ocr.ocr(rotated_img)

                if result and len(result) > 0 and result[0] is not None:
                    for line in result[0]:
                        if isinstance(line, list) and len(line) >= 2:
                            text = line[1][0]
                            confidence = line[1][1]

                            bib_number = self.validate_bib_number(text, confidence)
                            if bib_number and (bib_number not in valid_detections or 
                                             confidence > valid_detections[bib_number]):
                                valid_detections[bib_number] = confidence

            detected_numbers = list(valid_detections.keys())
            if detected_numbers:
                print(f"Detected bib numbers in {image_name}: {', '.join(detected_numbers)}")
            else:
                print(f"No bib numbers detected in {image_name}")

            return detected_numbers, valid_detections

        except Exception as e:
            print(f"Error processing image {image_name}: {str(e)}")
            return [], {}
