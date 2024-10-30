from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseUpload
import json
import io
from pathlib import Path

class DriveDataHandler:
    def __init__(self, service):
        """Initialize with an authenticated Google Drive service."""
        self.service = service
        self.results_folder_id = None
        
    def create_or_get_results_folder(self, parent_folder_id):
        """Create or get 'results_json' folder in the specified parent folder."""
        # Check if results folder exists
        query = f"name='results_json' and '{parent_folder_id}' in parents and mimeType='application/vnd.google-apps.folder'"
        results = self.service.files().list(q=query, fields="files(id, name)").execute()
        items = results.get('files', [])
        
        if items:
            self.results_folder_id = items[0]['id']
            print(f"Found results folder: {self.results_folder_id}")
        else:
            # Create results folder
            file_metadata = {
                'name': 'results_json',
                'mimeType': 'application/vnd.google-apps.folder',
                'parents': [parent_folder_id]
            }
            file = self.service.files().create(body=file_metadata, fields='id').execute()
            self.results_folder_id = file['id']
            print(f"Created results folder: {self.results_folder_id}")
            
        return self.results_folder_id

    def update_or_create_json(self, metadata, filename):
        """Update existing JSON file or create new one in Google Drive."""
        if not self.results_folder_id:
            raise ValueError("Results folder ID not set. Call create_or_get_results_folder first.")
            
        # Check if file already exists
        query = f"name='{filename}' and '{self.results_folder_id}' in parents"
        results = self.service.files().list(q=query, fields="files(id, name)").execute()
        items = results.get('files', [])
        
        # Convert metadata to JSON string and create media upload
        json_data = json.dumps(metadata, indent=4).encode('utf-8')
        media = MediaIoBaseUpload(
            io.BytesIO(json_data),
            mimetype='application/json',
            resumable=True
        )
        
        if items:
            # Update existing file
            file_id = items[0]['id']
            self.service.files().update(
                fileId=file_id,
                media_body=media
            ).execute()
            print(f"Updated JSON file: {filename}")
        else:
            # Create new file
            file_metadata = {
                'name': filename,
                'parents': [self.results_folder_id]
            }
            self.service.files().create(
                body=file_metadata,
                media_body=media,
                fields='id'
            ).execute()
            print(f"Created new JSON file: {filename}")

    def get_json_data(self, filename):
        """Retrieve JSON data from Google Drive."""
        if not self.results_folder_id:
            raise ValueError("Results folder ID not set. Call create_or_get_results_folder first.")
            
        query = f"name='{filename}' and '{self.results_folder_id}' in parents"
        results = self.service.files().list(q=query, fields="files(id)").execute()
        items = results.get('files', [])
        
        if items:
            file_id = items[0]['id']
            request = self.service.files().get_media(fileId=file_id)
            content = request.execute()
            return json.loads(content)
        return None

    def list_all_results(self):
        """List all JSON results files in the results folder."""
        if not self.results_folder_id:
            raise ValueError("Results folder ID not set. Call create_or_get_results_folder first.")
            
        query = f"'{self.results_folder_id}' in parents and mimeType='application/json'"
        results = self.service.files().list(q=query, fields="files(id, name)").execute()
        return results.get('files', [])