import os
import io
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from typing import Dict, List, Tuple, Optional
from concurrent.futures import ThreadPoolExecutor
import logging
from small_image_processing import BibNumberDetector as SmallImageDetector
from large_image_processing import BibNumberDetector as LargeImageDetector
import argparse
import json
import sys
import traceback
import base64

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Enable CUDA for OpenCV if available
if cv2.cuda.getCudaEnabledDeviceCount() > 0:
    logger.info("CUDA is available for OpenCV - GPU acceleration enabled")
else:
    logger.warning("CUDA is not available for OpenCV - falling back to CPU")

class BibDetectionRouter:
    def __init__(self):
        # Setup logging
        self.logger = logging.getLogger(__name__)
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter(
            '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        ))
        self.logger.addHandler(handler)
        self.logger.setLevel(logging.INFO)
        
        # Initialize core detectors
        self.small_detector = SmallImageDetector()
        self.large_detector = LargeImageDetector()
        self.size_threshold = 1000000  # 1MB threshold (1,000 KB)
        
        # Adjust number of workers based on GPU memory
        if cv2.cuda.getCudaEnabledDeviceCount() > 0:
            # Start with fewer workers when using GPU to avoid memory issues
            self.max_workers = 2
        else:
            self.max_workers = 4

    def get_image_size(self, image_data: bytes) -> int:
        """Get the size of image data in bytes."""
        if isinstance(image_data, (bytes, io.BytesIO)):
            return len(image_data.getvalue()) if isinstance(image_data, io.BytesIO) else len(image_data)
        return 0

    def process_single_image(self, image_data: bytes, image_path: str, photo_id: str) -> Tuple[str, List[str], Dict[str, float]]:
        """Process a single image and return path and detections."""
        try:
            # Convert bytes to image
            image = Image.open(io.BytesIO(image_data)).convert('RGB')
            img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            
            # Upload to GPU if available
            if cv2.cuda.getCudaEnabledDeviceCount() > 0:
                img_cv = cv2.cuda_GpuMat(img_cv)
            
            # Route to appropriate detector based on image size
            image_size = self.get_image_size(image_data)
            detector = self.large_detector if image_size >= self.size_threshold else self.small_detector
            
            # Process image
            detected_numbers, confidence_scores = detector.process_image(
                img_cv.download() if isinstance(img_cv, cv2.cuda_GpuMat) else img_cv, 
                image_path
            )
            
            return image_path, detected_numbers, confidence_scores
            
        except Exception as e:
            self.logger.error(f"Error processing {image_path}: {str(e)}")
            return image_path, [], {}

    def process_image_batch(self, images: List[Dict]) -> Dict[str, Dict]:
        """Process multiple images in parallel batch."""
        results = {}
        
        # Process images in parallel
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            future_to_img = {}
            
            for img in images:
                try:
                    # Decode base64 image data
                    image_data = base64.b64decode(img['data'])
                    
                    future = executor.submit(
                        self.process_single_image,
                        image_data,
                        img['path'],
                        img.get('id')
                    )
                    future_to_img[future] = img
                    
                except Exception as e:
                    self.logger.error(f"Error preparing {img['path']}: {str(e)}")
                    results[img['path']] = {
                        'numbers': [],
                        'confidence_scores': {},
                        'photo_id': img.get('id'),
                        'error': str(e)
                    }
            
            # Collect results
            for future in future_to_img:
                img = future_to_img[future]
                try:
                    image_path, detected_numbers, confidence_scores = future.result()
                    
                    results[image_path] = {
                        'numbers': detected_numbers,
                        'confidence_scores': confidence_scores,
                        'photo_id': img.get('id')
                    }
                    
                except Exception as e:
                    self.logger.error(f"Error processing {img['path']}: {str(e)}")
                    results[img['path']] = {
                        'numbers': [],
                        'confidence_scores': {},
                        'photo_id': img.get('id'),
                        'error': str(e)
                    }
        
        return results

# Rest of the code remains the same...












def process_images(meet_id: str, data_file: str) -> Dict:
    """Process images using data from a file."""
    try:
        # Read image data from file
        with open(data_file, 'r') as f:
            images_data = json.load(f)
            
        logger.info(f"Processing {len(images_data)} images for meet {meet_id}")
        router = BibDetectionRouter()
        
        # Process all images
        results = router.process_image_batch(images_data)
        
        # Return results
        final_results = {
            'success': True,
            'meet_id': meet_id,
            'results': results
        }
        
        # Only print the JSON results to stdout
        print(json.dumps(final_results, indent=2))
        return final_results
        
    except Exception as e:
        logger.error(f"Error processing images: {str(e)}")
        logger.error(traceback.format_exc())
        error_result = {
            'success': False,
            'error': str(e)
        }
        print(json.dumps(error_result))
        return error_result


def main():
    parser = argparse.ArgumentParser(description='Process bib detection for images')
    parser.add_argument('--meet-id', required=True, help='Meeting ID')
    parser.add_argument('--data-file', required=True, help='Path to JSON file containing image data')
    
    args = parser.parse_args()
    
    try:
        # Process images
        results = process_images(args.meet_id, args.data_file)
        
        # Exit with appropriate status code
        sys.exit(0 if results['success'] else 1)
            
    except Exception as e:
        logger.error(f"Main function error: {str(e)}")
        logger.error(traceback.format_exc())
        print(json.dumps({
            'success': False,
            'error': str(e)
        }))
        sys.exit(1)


if __name__ == '__main__':
    main()