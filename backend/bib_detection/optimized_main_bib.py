# main_bib.py
import os
import sys
from pathlib import Path
import cv2
from PIL import Image
import io
import logging
from typing import List, Optional, Dict, Tuple
from collections import defaultdict
from image_router import BibDetectionRouter, process_new_images

class BibDetectionRunner:
    def __init__(self, mode='local'):
        # Setup logging
        self.logger = logging.getLogger(__name__)
        self.setup_logging()
        
        # Initialize components
        self.mode = mode
        self.router = BibDetectionRouter(initialize_firebase=(mode == 'firestore'))
        self.BATCH_SIZE = 50
        self.image_extensions = {'.jpg', '.jpeg', '.png', '.gif'}

    def setup_logging(self):
        """Configure logging with proper formatting."""
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
            handlers=[
                logging.FileHandler('bib_detection_runner.log'),
                logging.StreamHandler()
            ]
        )

    def _process_image_file(self, image_path: Path) -> List[str]:
        """Process a single image file."""
        try:
            self.logger.info(f"Processing image: {image_path}")
            with open(image_path, 'rb') as f:
                image_data = f.read()
            
            results = self.router.process_image_batch([(image_data, str(image_path.name))])
            bib_numbers = results.get(str(image_path.name), [])
            
            # Log results
            if bib_numbers:
                self.logger.info(f"Detected numbers in {image_path.name}: {', '.join(map(str, bib_numbers))}")
            else:
                self.logger.info(f"No numbers detected in {image_path.name}")
                
            return bib_numbers
            
        except Exception as e:
            self.logger.error(f"Error processing {image_path}: {str(e)}", exc_info=True)
            return []

    def _process_image_batch(self, image_paths: List[Path]) -> List[Tuple[Path, List[str]]]:
        """Process a batch of images."""
        try:
            # Prepare batch data
            batch_data = []
            valid_paths = []
            
            for path in image_paths:
                try:
                    with open(path, 'rb') as f:
                        image_data = f.read()
                    batch_data.append((image_data, str(path.name)))
                    valid_paths.append(path)
                except Exception as e:
                    self.logger.error(f"Error reading {path}: {str(e)}")
                    continue
            
            if not batch_data:
                return []
            
            # Process batch
            results = self.router.process_image_batch(batch_data)
            
            # Prepare results
            processed_results = []
            for path, bib_numbers in zip(valid_paths, [results.get(str(p.name), []) for p in valid_paths]):
                processed_results.append((path, bib_numbers))
                
                # Log results
                if bib_numbers:
                    self.logger.info(f"Detected numbers in {path.name}: {', '.join(map(str, bib_numbers))}")
                else:
                    self.logger.info(f"No numbers detected in {path.name}")
            
            return processed_results
            
        except Exception as e:
            self.logger.error(f"Error processing batch: {str(e)}", exc_info=True)
            return [(path, []) for path in image_paths]

    def _collect_image_paths(self, directory: Path) -> List[Path]:
        """Collect all image paths from a directory."""
        image_paths = []
        try:
            for item in directory.glob('**/*'):
                if item.is_file() and item.suffix.lower() in self.image_extensions:
                    image_paths.append(item)
        except Exception as e:
            self.logger.error(f"Error collecting image paths from {directory}: {str(e)}")
        return sorted(image_paths)  # Sort for consistent processing order

    def process_local_path(self, path: str) -> None:
        """Process a single image or directory of images."""
        try:
            path = Path(path)
            if not path.exists():
                self.logger.error(f"Path not found: {path}")
                return

            # Process single file
            if path.is_file():
                if path.suffix.lower() in self.image_extensions:
                    bib_numbers = self._process_image_file(path)
                    self._print_results(path.name, bib_numbers)
                else:
                    self.logger.error(f"Invalid file type: {path}")
                return

            # Process directory
            if path.is_dir():
                self.logger.info(f"Processing directory: {path}")
                image_paths = self._collect_image_paths(path)
                
                if not image_paths:
                    self.logger.info("No valid images found in directory")
                    return
                
                total_images = len(image_paths)
                processed_count = 0
                total_detections = 0
                
                print(f"\nFound {total_images} images to process")
                
                # Process images in batches
                for i in range(0, len(image_paths), self.BATCH_SIZE):
                    batch = image_paths[i:i + self.BATCH_SIZE]
                    print(f"\nProcessing batch {(i // self.BATCH_SIZE) + 1} "
                          f"({min(i + self.BATCH_SIZE, total_images)}/{total_images} images)")
                    
                    results = self._process_image_batch(batch)
                    
                    for path, bib_numbers in results:
                        processed_count += 1
                        total_detections += len(bib_numbers)
                        
                print(f"\nProcessing complete:")
                print(f"Processed {processed_count}/{total_images} images")
                print(f"Total bib numbers detected: {total_detections}")
                return

            self.logger.error("Please provide a valid image file or directory path")
            
        except Exception as e:
            self.logger.error(f"Error processing path: {str(e)}", exc_info=True)

    def process_firestore_folders(self, folder_names: Optional[List[str]] = None) -> None:
        """Process images from Firestore storage."""
        if self.mode != 'firestore':
            self.logger.error("Error: Must be in firestore mode to process Firestore folders")
            return
            
        try:
            process_new_images(folder_names)
        except Exception as e:
            self.logger.error(f"Error processing Firestore folders: {str(e)}", exc_info=True)

    def _print_results(self, image_name: str, bib_numbers: List[str]) -> None:
        """Print detection results in a formatted way."""
        print("\nResults:")
        print("-" * 50)
        print(f"Image: {image_name}")
        if bib_numbers:
            print(f"Detected numbers: {', '.join(map(str, bib_numbers))}")
        else:
            print("No numbers detected")
        print("-" * 50)

def main():
    try:
        # Parse command line arguments
        if len(sys.argv) < 2:
            print("Usage: python main_bib.py [local|firestore] [path_to_image_or_directory]")
            sys.exit(1)

        mode = sys.argv[1].lower()
        if mode not in ['local', 'firestore']:
            print("Invalid mode. Use 'local' or 'firestore'")
            sys.exit(1)

        # Initialize runner
        runner = BibDetectionRunner(mode)

        # Process based on mode
        if mode == 'local':
            if len(sys.argv) < 3:
                print("Please provide a path to an image or directory")
                sys.exit(1)
            path = sys.argv[2]
            runner.process_local_path(path)
        else:  # firestore mode
            folders = sys.argv[2:] if len(sys.argv) > 2 else None
            runner.process_firestore_folders(folders)

    except Exception as e:
        logging.error(f"Error in main: {str(e)}", exc_info=True)
        sys.exit(1)

if __name__ == '__main__':
    main()