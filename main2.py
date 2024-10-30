from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload, MediaIoBaseUpload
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
from dotenv import load_dotenv

# Load Firebase configuration from .env file
load_dotenv()

firebase_api_key = os.getenv('FIREBASE_API_KEY')
firebase_auth_domain = os.getenv('FIREBASE_AUTH_DOMAIN')
firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
# Access other Firebase configuration variables as needed

# Google Drive API setup
SCOPES = ['https://www.googleapis.com/auth/drive']

class BibNumberDetector:
    def __init__(self, service=None, results_folder_id=None):
        self.ocr = PaddleOCR(
            use_angle_cls=True,
            lang='en',
            show_log=False,
            det_db_thresh=0.3,
            det_db_box_thresh=0.3
        )
        self.number_frequencies = Counter()
        self.service = service
        self.results_folder_id = results_folder_id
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

    def save_locally(self, metadata, image_name):
        """Save metadata in JSON format in the results2 folder."""
        base_name = Path(image_name).stem
        metadata_path = self.results_dir / f"{base_name}_results.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=4)
        print(f"Saved results locally to {metadata_path}")

    def save_to_drive(self, metadata, image_name):
        """Save metadata to Google Drive results_json folder."""
        if not self.service or not self.results_folder_id:
            return
            
        try:
            json_data = json.dumps(metadata, indent=4).encode('utf-8')
            
            query = f"name='{Path(image_name).stem}_results.json' and '{self.results_folder_id}' in parents"
            existing_files = self.service.files().list(q=query, fields="files(id)").execute()
            
            media = MediaIoBaseUpload(
                io.BytesIO(json_data),
                mimetype='application/json',
                resumable=True
            )
            
            if existing_files.get('files'):
                file_id = existing_files['files'][0]['id']
                self.service.files().update(
                    fileId=file_id,
                    media_body=media
                ).execute()
                print(f"Updated results in Drive for {image_name}")
            else:
                file_metadata = {
                    'name': f"{Path(image_name).stem}_results.json",
                    'parents': [self.results_folder_id]
                }
                self.service.files().create(
                    body=file_metadata,
                    media_body=media,
                    fields='id'
                ).execute()
                print(f"Created new results in Drive for {image_name}")
        except Exception as e:
            print(f"Error saving to Drive: {str(e)}")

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

        # Create metadata exactly like original code
        metadata = {
            "image_name": image_name,
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "detections": [
                {
                    "bib": num,
                    "confidence": conf
                }
                for num, conf in unique_detections.items()
                if num in valid_numbers
            ]
        }

        # Save results
        self.save_locally(metadata, image_name)
        if self.service and self.results_folder_id:
            self.save_to_drive(metadata, image_name)

        if valid_numbers:
            print(f"Detected bib numbers in {image_name}: {', '.join(valid_numbers)}")
        else:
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

def get_results_folder_id(service, parent_folder_id):
    """Get the ID of the results_json folder."""
    query = f"name='results_json' and '{parent_folder_id}' in parents"
    results = service.files().list(q=query, fields="files(id, name)").execute()
    items = results.get('files', [])
    
    if items:
        print(f"Found results_json folder: {items[0]['id']}")
        return items[0]['id']
    return None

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

def download_and_process_images(service, items, results_folder_id):
    """Download images from Google Drive and process them."""
    detector = BibNumberDetector(service, results_folder_id)

    for item in items:
        try:
            print(f"Downloading {item['name']} ({item['id']})")
            request = service.files().get_media(fileId=item['id'])
            fh = io.BytesIO()
            downloader = MediaIoBaseDownload(fh, request)

            done = False
            while done is False:
                status, done = downloader.next_chunk()
                print(f'Download {int(status.progress() * 100)}%.')
            
            fh.seek(0)
            image = Image.open(fh).convert('RGB')
            img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
            detector.process_image(img_cv, item['name'])
            
        except Exception as e:
            print(f"Error processing {item['name']}: {str(e)}")
            continue

def main():
    try:
        creds = None
        if os.path.exists('token.json'):
            creds = Credentials.from_authorized_user_file('token.json', SCOPES)

        if not creds or not creds.valid:
            if creds and creds.expired and creds.refresh_token:
                creds.refresh(Request())
            else:
                flow = InstalledAppFlow.from_client_secrets_file(
                    'client_secret_928062591798-01q19dcts6u83h79nl1c9i018pte7olc.apps.googleusercontent.com.json',
                    SCOPES)
                creds = flow.run_local_server(port=8080)

            with open('token.json', 'w') as token:
                token.write(creds.to_json())

        service = build('drive', 'v3', credentials=creds)
        
        folder_id = get_folder_id(service, 'Test Folder')
        if folder_id:
            results_folder_id = get_results_folder_id(service, folder_id)
            if not results_folder_id:
                print("Error: results_json folder not found")
                return
                
            items = list_files_in_folder(service, folder_id)
            if items:
                download_and_process_images(service, items, results_folder_id)
            else:
                print('No files found in the folder.')

    except Exception as e:
        print(f"Error in main: {str(e)}")

if __name__ == '__main__':
    main()