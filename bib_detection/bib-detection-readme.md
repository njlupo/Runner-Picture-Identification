# Bib Number Detection System

A Python-based system for detecting bib numbers in race photos, with support for both local image processing and Firebase/Firestore integration.

## Quick Start

Run the system using the main script (`main_bib.py`):

```bash
# For local image processing
python main_bib.py local path/to/image.jpg
python main_bib.py local path/to/directory

# For Firestore processing
python main_bib.py firestore [optional_folder_names]
```

## Prerequisites

### Required Python Packages
```bash
pip install opencv-python numpy paddlepaddle paddleocr pillow firebase-admin python-dotenv scipy
```

### Firebase Setup (for Firestore mode)
1. Place your Firebase credentials file (`bib-identification-firebase-adminsdk-uphui-70219c093a.json`) in the parent directory
2. Create a `.env` file in the parent directory with:
```
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_bucket_name
```

## Image Processing Pipeline

### Router Decision Logic
1. Images are first analyzed for size:
   - Under 100KB → Small Image Pipeline
   - Over 100KB → Large Image Pipeline

### Small Image Processing Pipeline
Optimized for lower resolution images with simpler processing:

1. **Image Preparation**
   - Convert to RGB format
   - Create multiple rotations (0°, 90°, 180°, 270°)

2. **OCR Processing**
   - Uses PaddleOCR with optimized settings:
     - Detection threshold: 0.3
     - Box threshold: 0.3
     - Side length limit: 960px
   - Processes each rotation independently

3. **Number Validation**
   - Extracts 3-4 digit numbers
   - Confidence thresholds:
     - 3-digit numbers: 85% confidence required
     - 4-digit numbers: 75% confidence required

### Large Image Processing Pipeline
Enhanced processing for high-resolution images:

1. **Image Preprocessing**
   ```python
   # Sequence of preprocessing steps
   1. Grayscale conversion
   2. CLAHE (Contrast Limited Adaptive Histogram Equalization)
      - Clip Limit: 4.0
      - Tile Grid: 8x8
   3. Unsharp masking
      - Gaussian blur with sigma=2.0
      - Enhancement factor: 2.0
   4. Bilateral filtering
      - d=9, sigmaColor=75, sigmaSpace=75
   5. Adaptive thresholding
      - Block size: 25
      - C value: 5
   6. Morphological operations
      - Closing operation with 2x2 kernel
   ```

2. **ROI (Region of Interest) Processing**
   - Creates central focus area:
     - Vertical: 25% to 75% of image height
     - Horizontal: 25% to 75% of image width

3. **Multi-Scale Processing**
   - Processes image at different scales:
     - 0.75x original size
     - 1.25x original size
     - 1.5x original size
     - 2.0x original size

4. **OCR Configuration**
   - PaddleOCR settings:
     - Detection threshold: 0.15
     - Box threshold: 0.15
     - Side length limit: 2880px
     - Angle classification enabled

5. **Number Validation**
   - Extracts 4-5 digit numbers
   - Confidence thresholds:
     - 4-digit numbers: 90% confidence required
     - 5-digit numbers: 80% confidence required

6. **Multiple Processing Passes**
   The system processes:
   - Original RGB image
   - Preprocessed version
   - Contrast-enhanced version
   - Multiple scaled versions

### Post-Processing and Validation

1. **Number Deduplication**
   - Compares similar numbers
   - Keeps highest confidence detection
   - Removes near-duplicate detections

2. **Confidence Scoring**
   ```python
   Scoring criteria:
   - Base confidence from OCR
   - Adjustments based on:
     - Number length
     - Detection location
     - Image quality
   ```

3. **Result Aggregation**
   - Combines results from multiple processing passes
   - Filters out low-confidence detections
   - Merges similar detections with confidence weighting

## System Components

### 1. Image Router (`image_router.py`)
- Routes images to appropriate detectors based on size
- Handles Firebase/Firestore integration
- Manages metadata storage and processing status

[Previous sections remain the same...]

## Development Notes

- The size threshold between small and large image processing is 100KB
- Small image processor focuses on 3-4 digit numbers
- Large image processor focuses on 4-5 digit numbers
- Both processors use PaddleOCR with optimized settings
- Firebase integration is optional for local processing

[Rest of the README remains the same...]
