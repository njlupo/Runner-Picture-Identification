# local_runner.py
import os
import sys
from pathlib import Path
import cv2
from PIL import Image
import io
from image_router import BibDetectionRouter, process_new_images

class BibDetectionRunner:
    def __init__(self, mode='local'):
        self.mode = mode
        self.router = BibDetectionRouter(initialize_firebase=(mode == 'firestore'))

    def process_local_path(self, path):
        """Process a single image or directory of images."""
        try:
            path = Path(path)
            if not path.exists():
                print(f"Path not found: {path}")
                return

            image_extensions = {'.jpg', '.jpeg', '.png', '.gif'}
            
            # If it's a file, process just that file
            if path.is_file() and path.suffix.lower() in image_extensions:
                try:
                    print(f"\nProcessing image: {path}")
                    with open(path, 'rb') as f:
                        image_data = f.read()
                    
                    bib_numbers = self.router.process_image(
                        image_data,
                        str(path.name)
                    )
                    
                    print("\nResults:")
                    print("-" * 50)
                    print(f"Image: {path.name}")
                    if bib_numbers:
                        print(f"Detected numbers: {', '.join(map(str, bib_numbers))}")
                    else:
                        print("No numbers detected")
                    print("-" * 50)
                    
                except Exception as e:
                    print(f"Error processing {path}: {str(e)}")
            
            # If it's a directory, process all images in it
            elif path.is_dir():
                processed_count = 0
                print(f"\nProcessing directory: {path}")
                
                for image_path in path.glob('**/*'):
                    if image_path.suffix.lower() in image_extensions:
                        try:
                            print(f"\nProcessing: {image_path.name}")
                            with open(image_path, 'rb') as f:
                                image_data = f.read()
                            
                            bib_numbers = self.router.process_image(
                                image_data,
                                str(image_path.name)
                            )
                            
                            processed_count += 1
                            
                        except Exception as e:
                            print(f"Error processing {image_path}: {str(e)}")
                
                print(f"\nProcessing complete. Processed {processed_count} images.")
            
            else:
                print("Please provide a valid image file or directory path")

        except Exception as e:
            print(f"Error processing path: {str(e)}")

    def process_firestore_folders(self, folder_names=None):
        """Process images from Firestore storage."""
        if self.mode != 'firestore':
            print("Error: Must be in firestore mode to process Firestore folders")
            return
        process_new_images(folder_names)

def main():
    if len(sys.argv) < 2:
        print("Usage: python local_runner.py [local|firestore] [path_to_image_or_directory]")
        sys.exit(1)

    mode = sys.argv[1].lower()
    runner = BibDetectionRunner(mode)

    if mode == 'local':
        if len(sys.argv) < 3:
            print("Please provide a path to an image or directory")
            sys.exit(1)
        path = sys.argv[2]
        runner.process_local_path(path)
    
    elif mode == 'firestore':
        folders = sys.argv[2:] if len(sys.argv) > 2 else None
        runner.process_firestore_folders(folders)
    
    else:
        print("Invalid mode. Use 'local' or 'firestore'")
        sys.exit(1)

if __name__ == '__main__':
    main()