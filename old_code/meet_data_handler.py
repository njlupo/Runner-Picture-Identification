import os
import csv
import firebase_admin
from firebase_admin import credentials, firestore, storage
from datetime import datetime
import pandas as pd
import numpy as np
from dotenv import load_dotenv
from pathlib import Path

# Set meet_date as a global variable
meet_date = None

class MeetDataHandler:
    def __init__(self):
        # Load environment variables
        load_dotenv()
        
        # Get Firebase configurations
        firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
        storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
        
        # Initialize Firebase if not already initialized
        try:
            app = firebase_admin.get_app()
        except ValueError:
            cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
            firebase_admin.initialize_app(cred, {
                'projectId': firebase_project_id,
                'storageBucket': storage_bucket
            })
        
        # Initialize Firestore and Storage
        self.db = firestore.client()
        self.bucket = storage.bucket()
        
        # Get meet information from user
        self.meet_name = input("Enter the meet name: ").strip()
        self.meet_date = input("Enter the meet date (YYYYMMDD): ").strip()
        self.file_path = input("Enter the file path: ").strip()
        self.file_name = os.path.basename(self.file_path)
        
        # Create folder name and path
        self.picture_folder_name = f"{self.meet_name.lower().replace(' ', '_')}_{self.meet_date}"
        self.picture_folder_path = f"{storage_bucket}/{self.picture_folder_name}"

    def upload_to_storage(self, local_file_path, folder_name):
        """Upload a file to Firebase Storage within a specified folder."""
        blob = self.bucket.blob(f"{folder_name}/{Path(local_file_path).name}")
        blob.upload_from_filename(local_file_path)
        
        print(f"Uploaded file to storage path: {folder_name}/{Path(local_file_path).name}")
        return blob.public_url

    def convert_to_native_type(self, value):
        """Convert numpy/pandas types to native Python types."""
        if isinstance(value, (np.integer, pd.Int64Dtype)):
            return int(value) if pd.notna(value) else None
        elif isinstance(value, (np.floating, float)):
            return float(value) if pd.notna(value) else None
        elif isinstance(value, str):
            return str(value) if pd.notna(value) else None
        elif isinstance(value, (np.bool_)):
            return bool(value)
        elif isinstance(value, (np.ndarray, pd.Series)):
            return [self.convert_to_native_type(x) for x in value if pd.notna(x)]
        elif pd.isna(value):
            return None
        return value

    def process_time_string(self, time_str):
        """Convert time string to seconds."""
        try:
            if pd.isna(time_str):
                return None
            if ':' in str(time_str):
                minutes, seconds = time_str.split(':')
                return float(minutes) * 60 + float(seconds)
            return float(time_str)
        except (ValueError, AttributeError):
            return None

    def generate_meet_id(self, filepath):
        """Generate a meet ID from the CSV filename."""
        base_name = Path(filepath).stem.lower()
        base_name = base_name.replace('meet', '').replace('entries', '').replace('results', '')
        base_name = ''.join(e for e in base_name if e.isalnum())
        return f"{base_name}_{self.meet_date}"  # Using meet_date instead of current date

    def extract_meet_metadata(self, df):
        """Extract metadata about the meet from the dataset."""
        def safe_unique(series):
            try:
                return [self.convert_to_native_type(x) for x in series.unique() if pd.notna(x)]
            except:
                return []

        return {
            'total_entries': int(len(df)),
            'total_athletes': int(len(safe_unique(df['ANetAthleteId']))),
            'total_teams': int(len(safe_unique(df['TeamCode']))),
            'divisions': [str(x) for x in safe_unique(df['Division']) if x is not None],
            'events': [str(x) for x in safe_unique(df['Distance']) if x is not None],
            'genders': [str(x) for x in safe_unique(df['Gender']) if x is not None],
            'team_list': [str(x) for x in safe_unique(df['TeamName']) if x is not None],
            'processing_date': datetime.now().isoformat(),
            'last_updated': datetime.now().isoformat(),
            'file_info': {
                'file_path': self.file_path,
                'file_name': self.file_name
            },
            'picture_folder': {
                'picture_folder_path': self.picture_folder_path,
                'picture_folder_name': self.picture_folder_name
            },
            'meetID': self.picture_folder_name,
        }

    def format_entry_data(self, row):
        """Format a single meet entry."""
        try:
            return {
                'meet_date': self.meet_date,
                'picture_folder': {
                    'picture_folder_path': self.picture_folder_path,
                    'picture_folder_name': self.picture_folder_name
                },
                'file_info': {
                    'file_path': self.file_path,
                    'file_name': self.file_name
                },
                'athlete': {
                    'id': str(row['ANetAthleteId']) if pd.notna(row['ANetAthleteId']) else '',
                    'first_name': str(row['FirstName']) if pd.notna(row['FirstName']) else '',
                    'last_name': str(row['LastName']) if pd.notna(row['LastName']) else '',
                    'grade': self.convert_to_native_type(row['Grade']),
                    'gender': str(row['Gender']) if pd.notna(row['Gender']) else '',
                    'birthdate': str(row['Birthdate']) if pd.notna(row['Birthdate']) else '',
                    'registration_number': str(row['Reg Number']) if pd.notna(row['Reg Number']) else '',
                    'competition_number': self.convert_to_native_type(row['Comp Number'])
                },
                'team': {
                    'id': str(row['ANetTeamId']) if pd.notna(row['ANetTeamId']) else '',
                    'code': str(row['TeamCode']) if pd.notna(row['TeamCode']) else '',
                    'name': str(row['TeamName']) if pd.notna(row['TeamName']) else '',
                    'city': str(row['Team City']) if pd.notna(row['Team City']) else '',
                    'state': str(row['Team State']) if pd.notna(row['Team State']) else ''
                },
                'event': {
                    'division_id': str(row['DivID']) if pd.notna(row['DivID']) else '',
                    'division_number': self.convert_to_native_type(row['DivNum']),
                    'division_name': str(row['Division']) if pd.notna(row['Division']) else '',
                    'meters': self.convert_to_native_type(row['Meters']),
                    'distance': str(row['Distance']) if pd.notna(row['Distance']) else ''
                },
                'performance': {
                    'seed_time': {
                        'display': str(row['Seed']) if pd.notna(row['Seed']) else '',
                        'seconds': self.process_time_string(row['Seed'])
                    },
                    'acceptance_status': str(row['AcceptanceStatus']) if pd.notna(row['AcceptanceStatus']) else ''
                },
                'registration': {
                    'date_added': str(row['Date Added']) if pd.notna(row['Date Added']) else '',
                    'date_updated': str(row['Date Registration Updated']) if pd.notna(row['Date Registration Updated']) else '',
                    'registered_by': {
                        'name': str(row['Registered by Name']) if pd.notna(row['Registered by Name']) else '',
                        'email': str(row['Registered by Email']) if pd.notna(row['Registered by Email']) else ''
                    }
                },
                'system_info': {
                    'created_at': datetime.now().isoformat(),
                    'updated_at': datetime.now().isoformat()
                }
            }
        except Exception as e:
            print(f"Error formatting entry data: {str(e)}")
            raise

    def upload_to_firestore(self, collection_name, document_id, data):
        """Upload data to Firestore."""
        try:
            doc_ref = self.db.collection(collection_name).document(document_id)
            doc_ref.set(data)
            print(f"Successfully uploaded to Firestore: {collection_name}/{document_id}")
        except Exception as e:
            print(f"Error uploading to Firestore: {str(e)}")
            raise

    def process_meets(self, csv_filepath):
        """Process meet data from CSV and upload to Firestore."""
        try:
            # Read CSV file
            df = pd.read_csv(csv_filepath)
            
            # Generate meet ID
            meet_id = self.generate_meet_id(csv_filepath)
            
            # Extract meet metadata
            meet_metadata = self.extract_meet_metadata(df)
            
            # Upload meet metadata to Firestore
            self.upload_to_firestore('meet_data_collection', meet_id, meet_metadata)
            
            # Process each entry
            for _, row in df.iterrows():
                entry_data = self.format_entry_data(row)
                entry_id = f"{meet_id}_{row['ANetAthleteId']}"
                self.upload_to_firestore(f'meet_data_collection/{meet_id}/entries', entry_id, entry_data)
            
            print(f"Successfully processed meet: {meet_id}")
            return meet_id
            
        except Exception as e:
            print(f"Error processing meet: {str(e)}")
            raise

def main():
    handler = MeetDataHandler()
    
    # Process meet using the file path provided during initialization
    meet_id = handler.process_meets(handler.file_path)
    
    # Upload to Firebase Storage
    folder_name = handler.picture_folder_name
    public_url = handler.upload_to_storage(handler.file_path, folder_name)
    
    print(f"Meet processed successfully. Meet ID: {meet_id}")
    print(f"File uploaded successfully. Public URL: {public_url}")
    print(f"Picture folder name: {handler.picture_folder_name}")
    print(f"Picture folder path: {handler.picture_folder_path}")

if __name__ == "__main__":
    main()