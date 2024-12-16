# new_main.py - Core detector for large images
import numpy as np
import cv2
from paddleocr import PaddleOCR
import re
from collections import Counter
import logging

logger = logging.getLogger(__name__)

class BibNumberDetector:
    def __init__(self):
        # Initialize OCR with GPU settings
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.15,
            det_db_box_thresh=0.15,
            rec_model_dir='ch_PP-OCRv3_rec',
            det_limit_side_len=2880,
            # GPU configuration
            use_gpu=True,
            gpu_mem=2000,  # Allocate 2GB GPU memory
            enable_mkldnn=True,  # Enable MKL-DNN acceleration
            cpu_threads=4  # Fallback CPU threads if GPU is unavailable
        )
        self.number_frequencies = Counter()
        
        # Check CUDA availability for OpenCV
        self.has_cuda = cv2.cuda.getCudaEnabledDeviceCount() > 0
        if self.has_cuda:
            # Initialize CUDA streams for parallel processing
            self.cuda_stream = cv2.cuda.Stream()
            logger.info("CUDA enabled for image processing")
        else:
            logger.warning("CUDA not available - using CPU processing")

    def preprocess_image(self, image):
        """Enhanced preprocessing for large images with GPU acceleration."""
        try:
            if self.has_cuda:
                # Upload image to GPU
                gpu_image = cv2.cuda_GpuMat()
                gpu_image.upload(image)
                
                # GPU-accelerated grayscale conversion
                gray_gpu = cv2.cuda.cvtColor(gpu_image, cv2.COLOR_BGR2GRAY, stream=self.cuda_stream)
                
                # Download for CPU operations that don't have GPU equivalents
                gray = gray_gpu.download()
                
                # CLAHE (currently no GPU implementation in OpenCV)
                clahe = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8,8))
                enhanced = clahe.apply(gray)
                
                # Upload enhanced image back to GPU
                enhanced_gpu = cv2.cuda_GpuMat()
                enhanced_gpu.upload(enhanced)
                
                # GPU-accelerated Gaussian blur
                gaussian_gpu = cv2.cuda.GaussianBlur(enhanced_gpu, (0, 0), 2.0)
                
                # Download for CPU operations
                gaussian = gaussian_gpu.download()
                enhanced = enhanced_gpu.download()
                
                # Unsharp masking on CPU (complex operation)
                unsharp = cv2.addWeighted(enhanced, 2.0, gaussian, -1.0, 0)
                
                # Upload back to GPU for remaining operations
                unsharp_gpu = cv2.cuda_GpuMat()
                unsharp_gpu.upload(unsharp)
                
                # GPU-accelerated bilateral filter
                denoised_gpu = cv2.cuda.bilateralFilter(unsharp_gpu, 9, 75, 75)
                denoised = denoised_gpu.download()
                
            else:
                # CPU fallback
                gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
                clahe = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8,8))
                enhanced = clahe.apply(gray)
                gaussian = cv2.GaussianBlur(enhanced, (0, 0), 2.0)
                unsharp = cv2.addWeighted(enhanced, 2.0, gaussian, -1.0, 0)
                denoised = cv2.bilateralFilter(unsharp, 9, 75, 75)
            
            # Adaptive thresholding (CPU operation)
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
            logger.error(f"Error in preprocessing: {str(e)}")
            return image

    def process_image(self, image, image_name=""):
        """Process a single image with GPU acceleration where available."""
        try:
            valid_detections = {}
            
            # Create ROI mask
            height, width = image.shape[:2]
            roi_mask = np.zeros((height, width), dtype=np.uint8)
            roi_mask[height//4:3*height//4, width//4:3*width//4] = 255
            
            if self.has_cuda:
                # Upload image to GPU
                gpu_image = cv2.cuda_GpuMat()
                gpu_image.upload(image)
                
                # GPU-accelerated color conversion
                rgb_version_gpu = cv2.cuda.cvtColor(gpu_image, cv2.COLOR_BGR2RGB)
                rgb_version = rgb_version_gpu.download()
                
                # Process original image
                self._process_version(rgb_version, valid_detections)
                
                # Process preprocessed version
                preprocessed = self.preprocess_image(image)
                preprocessed = cv2.bitwise_and(preprocessed, preprocessed, mask=roi_mask)
                self._process_version(preprocessed, valid_detections)
                
                # Try with increased contrast using GPU
                contrast_gpu = cv2.cuda.multiply(gpu_image, 2.0)
                contrast_gpu = cv2.cuda.add(contrast_gpu, -50)
                contrast = contrast_gpu.download()
                self._process_version(contrast, valid_detections)
                
            else:
                # CPU fallback processing
                rgb_version = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
                self._process_version(rgb_version, valid_detections)
                
                preprocessed = self.preprocess_image(image)
                preprocessed = cv2.bitwise_and(preprocessed, preprocessed, mask=roi_mask)
                self._process_version(preprocessed, valid_detections)
                
                contrast = cv2.convertScaleAbs(image, alpha=2.0, beta=-50)
                self._process_version(contrast, valid_detections)
            
            # Try multiple scales
            scales = [0.75, 1.25, 1.5, 2.0]
            for scale in scales:
                width = int(image.shape[1] * scale)
                height = int(image.shape[0] * scale)
                
                if self.has_cuda:
                    # GPU-accelerated resizing
                    resized_gpu = cv2.cuda.resize(gpu_image, (width, height))
                    resized = resized_gpu.download()
                    
                    preprocessed_gpu = cv2.cuda_GpuMat()
                    preprocessed_gpu.upload(preprocessed)
                    resized_prep_gpu = cv2.cuda.resize(preprocessed_gpu, (width, height))
                    resized_prep = resized_prep_gpu.download()
                else:
                    # CPU fallback resizing
                    resized = cv2.resize(image, (width, height))
                    resized_prep = cv2.resize(preprocessed, (width, height))
                
                self._process_version(resized, valid_detections)
                self._process_version(resized_prep, valid_detections)

            detected_numbers = list(valid_detections.keys())
            if detected_numbers:
                logger.info(f"Detected bib numbers in {image_name}: {', '.join(detected_numbers)}")
            else:
                logger.info(f"No bib numbers detected in {image_name}")

            return detected_numbers, valid_detections

        except Exception as e:
            logger.error(f"Error processing image {image_name}: {str(e)}")
            return [], {}

    # Rest of the methods remain the same...

    def validate_bib_number(self, text, confidence):
        """Enhanced bib number validation for large images."""
        try:
            text = text.strip()
            numbers = re.findall(r'\d{4,5}', text)  # Look for 4-5 digit numbers
            
            if numbers:
                number = numbers[0]
                if len(number) == 5:
                    required_confidence = 0.80
                elif len(number) == 4:
                    required_confidence = 0.90
                else:
                    return None
                    
                if confidence >= required_confidence:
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

    def _process_version(self, image_version, valid_detections):
        """Process a single version of the image."""
        result = self.ocr.ocr(image_version)
        if result and len(result) > 0 and result[0] is not None:
            for line in result[0]:
                if isinstance(line, list) and len(line) >= 2:
                    text = line[1][0]
                    confidence = line[1][1]
                    
                    text = ''.join(filter(lambda x: x.isdigit() or x.isspace(), text))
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

