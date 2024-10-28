from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
import os
import io
from PIL import Image
import cv2
import numpy as np
from scipy.ndimage import rotate
from paddleocr import PaddleOCR
from pathlib import Path
import re
from collections import Counter
import json
from datetime import datetime

# Google Drive API setup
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
        self.results_dir = Path('./results2')
        self.results_dir.mkdir(exist_ok=True)

    def validate_bib_number(self, text, confidence):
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
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        metadata = {
            "pictureID": image_name,
            "bib-numbers": bib_numbers,
            "timestamp": timestamp,
            "original-picture-location": "Google Drive"
        }
        return metadata

    def save_metadata(self, metadata):
        if not self.results_dir.exists():
            print("Creating 'results2' directory.")
            self.results_dir.mkdir(exist_ok=True)

        metadata_path = self.results_dir / f"{metadata['pictureID']}_metadata.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=4)
        print(f"Metadata saved for {metadata['pictureID']} at {metadata_path}")

    def process_image(self, image, image_name):
        try:
            img_rgb = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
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
                self.save_metadata(metadata)
                print(f"Detected bib numbers for {image_name}: {', '.join(bib_numbers)}")
            else:
                print(f"No bib numbers detected for {image_name}")

            return list(valid_numbers)

        except Exception as e:
            print(f"Error processing {image_name}: {str(e)}")
            return []

def get_folder_id(service, folder_name):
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

def list_files_in_folder(service, folder_id, detector):
    query = f"'{folder_id}' in parents"
    results = service.files().list(q=query, fields="files(id, name)").execute()
    items = results.get('files', [])

    if not items:
        print('No files found in the folder.')
    else:
        print('Files in the folder:')
        for item in items:
            print(f"{item['name']} ({item['id']})")
            download_and_process_image(service, item['id'], item['name'], detector)

def download_and_process_image(service, file_id, file_name, detector):
    request = service.files().get_media(fileId=file_id)
    fh = io.BytesIO()
    downloader = MediaIoBaseDownload(fh, request)

    done = False
    while not done:
        status, done = downloader.next_chunk()
        print(f'Download {int(status.progress() * 100)}% complete.')

    fh.seek(0)
    image = Image.open(fh)
    detector.process_image(image, file_name)

def main():
    creds = None
    if os.path.exists('token.json'):
        creds = Credentials.from_authorized_user_file('token.json', SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(
                'client_secret.json', SCOPES)
            creds = flow.run_local_server(port=8080)

        with open('token.json', 'w') as token:
            token.write(creds.to_json())

    service = build('drive', 'v3', credentials=creds)
    detector = BibNumberDetector()

    folder_id = get_folder_id(service, 'Test Folder')
    if folder_id:
        list_files_in_folder(service, folder_id, detector)

if __name__ == '__main__':
    main()
