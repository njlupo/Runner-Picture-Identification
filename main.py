import numpy as np
# pip install numpy
import cv2
# pip install opencv-python
from scipy.ndimage import rotate
#pip install scipy
from paddleocr import PaddleOCR
#pip install paddleocr
#pip install paddlepaddle
#pip install matplotlib
import os

# Initialize the OCR model
ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)

# Specify the path to the images
image_directory = './PhotoTest'  # Adjust this based on your folder structure

# Gather paths of all images in the specified directory
file = [os.path.join(image_directory, filename) for filename in os.listdir(image_directory) if filename.lower().endswith(('.png', '.jpg', '.jpeg'))]

# Debug: Print found image files
print("Image files found:", file)

# Process each image file
for i, img_path in enumerate(file):  # Process all images
    print(f'Processing image {i+1} at path: {img_path}')  # Debug: Print the current image path
    
    # Read and process the image
    img = cv2.imread(img_path)  # Read the image
    if img is None:
        print(f"Error loading image: {img_path}")  # Handle the case where the image could not be loaded
        continue
    
    img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)
    
    # Define rotation angles
    rotation_angles = [0, 90, 180, 270]
    
    # Apply OCR after rotating the image
    texts = []  # Initialize texts list here
    for angle in rotation_angles:
        rotate_img = rotate(img, -angle)  # Rotate the image
        result = ocr.ocr(rotate_img)  # Perform OCR
        
        # Check if result is valid before processing
        if result and len(result) > 0 and result[0] is not None:
            texts += [i[1][0] for i in result[0] if isinstance(i[1], tuple) and i[1][0].isnumeric()]
        else:
            print(f"No OCR result for image: {img_path} at angle {angle}")
    
    # Print unique detected number tags
    print(f"Detected number tags: {list(set(texts))}")
