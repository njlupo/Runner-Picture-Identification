from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
import os
import io
from PIL import Image
import numpy as np
import cv2
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
from pathlib import Path
import re
from collections import Counter
import json
from datetime import datetime

# Define the scopes your app will request (e.g., read-only access to Google Drive)
SCOPES = ['https://www.googleapis.com/auth/drive.readonly']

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
        # Create results2 directory
        self.results_dir = Path('./results2')
        self.results_dir.mkdir(exist_ok=True)

    def validate_bib_number(self, text, confidence):
        """Enhanced validation for bib numbers with substring and frequency checks."""
        text = text.strip()
        numbers = re.findall(r'\d+', text)
        
        if numbers:
            number = numbers[0]
            if 3 <= len(number) <= 4:
                required_confidence = 0.85 if len(number) == 3 else 0.75
                if confidence >= required_confidence:
                    return number
        return None

    def create_metadata(self, image_name, bib_numbers):
        """Create JSON metadata for each image processed."""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        # Remove file extension for the pictureID
        base_name = Path(image_name).stem
        metadata = {
            "pictureID": base_name,
            "bib-numbers": bib_numbers,
            "timestamp": timestamp,
            "original-picture-location": image_name
        }
        return metadata

    def save_metadata(self, metadata, image_name):
        """Save metadata in JSON format in the results2 folder."""
        # Remove file extension and use as base for JSON filename
        base_name = Path(image_name).stem
        metadata_path = self.results_dir / f"{base_name}_results.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=4)
        print(f"Saved results to {metadata_path}")

    def process_image(self, image, image_name):
        """Process a single image and return detected bib numbers."""
        img_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        rotations = [0, 90, 180, 270]
        detections = []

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
            metadata = self.create_metadata(image_name, bib_numbers)
            self.save_metadata(metadata, image_name)
            print(f"Detected bib numbers in {image_name}: {', '.join(bib_numbers)}")
        else:
            # Save empty results for images with no detections
            metadata = self.create_metadata(image_name, [])
            self.save_metadata(metadata, image_name)
            print(f"No bib numbers detected in {image_name}")

        return list(valid_numbers)

def get_folder_id(service, folder_name):
    """Get the ID of the specified folder in Google Drive."""
    query = f"name='{folder_name}' and mimeType='application/vnd.google-apps.folder'"
    results = service.files().list(q=query, fields="files(id, name)").execute()
    items = results.get('files', [])

    if not items:
        print(f'No folder found with the name: {folder_name}')
        return None
    else:
        folder_id = items[0]['id']
        print(f'Folder ID for "{folder_name}": {folder_id}')
        return folder_id

def list_files_in_folder(service, folder_id):
    """List files in the specified folder in Google Drive."""
    query = f"'{folder_id}' in parents and (mimeType contains 'image/')"
    results = service.files().list(
        q=query,
        pageSize=100,
        fields="files(id, name)"
    ).execute()
    items = results.get('files', [])
    
    if not items:
        print('No image files found in the folder.')
    else:
        print(f'Found {len(items)} image files:')
        for item in items:
            print(f'Name: {item["name"]}, ID: {item["id"]}')
            
    return items

def download_and_process_images(service, items):
    """Download images from Google Drive and process them."""
    detector = BibNumberDetector()

    for item in items:
        print(f"Downloading {item['name']} ({item['id']})")
        request = service.files().get_media(fileId=item['id'])
        fh = io.BytesIO()
        downloader = MediaIoBaseDownload(fh, request)

        done = False
        while done is False:
            status, done = downloader.next_chunk()
            print(f'Download {int(status.progress() * 100)}%.')
        
        # Seek to the beginning of the BytesIO buffer
        fh.seek(0)

        # Open the image using PIL
        image = Image.open(fh)
        img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)  # Convert to OpenCV format

        # Process the image to find bib numbers
        detector.process_image(img_cv, item['name'])

def main():
    creds = None
    # Check if token.json file exists, which stores user's access and refresh tokens
    if os.path.exists('token.json'):
        creds = Credentials.from_authorized_user_file('token.json', SCOPES)

    # If no valid credentials are available, request a login
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(
                'client_secret_928062591798-01q19dcts6u83h79nl1c9i018pte7olc.apps.googleusercontent.com.json', SCOPES)
            creds = flow.run_local_server(port=8080)

        # Save the credentials for the next run
        with open('token.json', 'w') as token:
            token.write(creds.to_json())

    # Create the Google Drive API service
    service = build('drive', 'v3', credentials=creds)

    # Get the folder ID for "Test Folder"
    folder_id = get_folder_id(service, 'Test Folder')

    # If the folder ID is found, list the files in it
    if folder_id:
        items = list_files_in_folder(service, folder_id)
        download_and_process_images(service, items)

if __name__ == '__main__':
    main()