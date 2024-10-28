import numpy as np
import cv2
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
from pathlib import Path
import re
from collections import Counter
import json
from datetime import datetime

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
        self.results_dir = Path('./results')
        self.results_dir.mkdir(exist_ok=True)

    def validate_bib_number(self, text, confidence):
        """
        Enhanced validation for bib numbers with substring and frequency checks.
        """
        text = text.strip()
        numbers = re.findall(r'\d+', text)
        
        if numbers:
            number = numbers[0]
            if 3 <= len(number) <= 4:
                required_confidence = 0.85 if len(number) == 3 else 0.75
                if confidence >= required_confidence:
                    return number
        return None

    def create_metadata(self, image_path, bib_numbers):
        """Create JSON metadata for each image processed."""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        metadata = {
            "pictureID": image_path.stem,
            "bib-numbers": bib_numbers,
            "timestamp": timestamp,
            "original-picture-location": str(image_path.resolve())
        }
        return metadata

    def save_metadata(self, metadata):
        """Save metadata in JSON format in the results folder."""
        metadata_path = self.results_dir / f"{metadata['pictureID']}_metadata.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=4)

    def process_image(self, image_path):
        """Process a single image and return detected bib numbers."""
        try:
            img = cv2.imread(str(image_path))
            if img is None:
                print(f"Error loading image: {image_path}")
                return []

            img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            rotations = [0, 90, 180, 270]
            detections = []

            # Rotate only if necessary (stop at first successful detection)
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
                
                if detections:
                    break

            unique_detections = {num: conf for num, conf in detections}
            valid_numbers = set()
            for number, conf in unique_detections.items():
                if not any(number in other or other in number for other in valid_numbers):
                    valid_numbers.add(number)
                    self.number_frequencies[number] += 1

            if valid_numbers:
                bib_numbers = list(valid_numbers)
                metadata = self.create_metadata(image_path, bib_numbers)
                self.save_metadata(metadata)
                print(f"Detected bib numbers for {image_path.name}: {', '.join(bib_numbers)}")
            else:
                print(f"No bib numbers detected for {image_path.name}")

            return list(valid_numbers)

        except Exception as e:
            print(f"Error processing {image_path}: {str(e)}")
            return []

    def process_directory(self, directory_path):
        """Process all images in a directory and save results."""
        directory = Path(directory_path)
        if not directory.exists():
            print(f"Error: Directory {directory_path} not found")
            return

        valid_extensions = {'.jpg', '.jpeg', '.png', '.bmp'}
        
        print("Analyzing all images...")
        for image_path in directory.iterdir():
            if image_path.suffix.lower() in valid_extensions:
                self.process_image(image_path)
        
        print("\nProcessing completed. JSON metadata saved in 'results' folder.")

def main():
    detector = BibNumberDetector()
    detector.process_directory('./PhotoTest')

if __name__ == "__main__":
    main()
