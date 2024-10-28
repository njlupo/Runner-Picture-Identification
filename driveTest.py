from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload  # Add this import
import os
import io
from PIL import Image

# Define the scopes your app will request (e.g., read-only access to Google Drive)
SCOPES = ['https://www.googleapis.com/auth/drive.readonly']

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
    query = f"'{folder_id}' in parents"
    print(f'Executing query: {query}')  # Debugging line to show the query
    results = service.files().list(q=query, fields="files(id, name)").execute()
    items = results.get('files', [])

    if not items:
        print('No files found in the folder.')
    else:
        print('Files in the folder:')
        for item in items:
            print(f"{item['name']} ({item['id']})")
            # Download and display the image
            download_and_display_image(service, item['id'], item['name'])

def download_and_display_image(service, file_id, file_name):
    """Download an image from Google Drive and display it."""
    request = service.files().get_media(fileId=file_id)
    fh = io.BytesIO()
    downloader = MediaIoBaseDownload(fh, request)

    done = False
    while done is False:
        status, done = downloader.next_chunk()
        print(f'Download {int(status.progress() * 100)}%.')
    
    # Seek to the beginning of the BytesIO buffer
    fh.seek(0)

    # Open and display the image using PIL
    image = Image.open(fh)
    image.show(title=file_name)  # Display the image with its name as the title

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
        list_files_in_folder(service, folder_id)

if __name__ == '__main__':
    main()
