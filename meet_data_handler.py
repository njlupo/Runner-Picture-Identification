import os
import csv
import firebase_admin
from firebase_admin import credentials, firestore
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
        
        # Initialize Firebase if not already initialized
        try:
            app = firebase_admin.get_app()
        except ValueError:
            cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
            firebase_admin.initialize_app(cred, {
                'projectId': firebase_project_id
            })
        
        # Initialize Firestore
        self.db = firestore.client()

    def convert_to_native_type(self, value):
        """Convert numpy/pandas types to native Python types."""
        if isinstance(value, (np.integer, int)):
            return int(value)
        elif isinstance(value, (np.floating, float)):
            return float(value)
        elif isinstance(value, str):
            return str(value)
        elif isinstance(value, (np.bool_)):
            return bool(value)
        elif isinstance(value, (np.ndarray, pd.Series)):
            return value.tolist()
        elif pd.isna(value):
            return None
        return value

    def process_time_string(self, time_str):
        """Convert time string to seconds."""
        try:
            if ':' in str(time_str):
                minutes, seconds = time_str.split(':')
                return float(minutes) * 60 + float(seconds)
            return float(time_str)
        except (ValueError, AttributeError):
            return None

    def generate_meet_id(self, filepath):
        """Generate a meet ID from the CSV filename."""
        base_name = Path(filepath).stem.lower()
        # Remove common words and special characters
        base_name = base_name.replace('meet', '').replace('entries', '').replace('results', '')
        base_name = ''.join(e for e in base_name if e.isalnum())
        # Add timestamp for uniqueness
        timestamp = datetime.now().strftime('%Y%m%d')
        return f"{base_name}_{timestamp}"

    def extract_meet_metadata(self, df):
        """Extract metadata about the meet from the dataset."""
        return {
            'total_entries': len(df),
            'total_athletes': len(df['ANetAthleteId'].unique()),
            'total_teams': len(df['TeamCode'].unique()),
            'divisions': sorted(df['Division'].unique()),
            'events': sorted(df['Distance'].unique()),
            'genders': sorted(df['Gender'].unique()),
            'team_list': sorted(df['TeamName'].unique()),
            'processing_date': datetime.now().isoformat(),
            'last_updated': datetime.now().isoformat()
        }

    def format_entry_data(self, row):
        """Format a single meet entry."""
        return {
            'meet_date': str(meet_date),  # Use global meet_date
            'athlete': {
                'id': str(row['ANetAthleteId']),
                'first_name': str(row['FirstName']),
                'last_name': str(row['LastName']),
                'grade': self.convert_to_native_type(row['Grade']),
                'gender': str(row['Gender']),
                'birthdate': str(row['Birthdate']),
                'registration_number': str(row['Reg Number']),
                'competition_number': self.convert_to_native_type(row['Comp Number'])
            },
            'team': {
                'id': str(row['ANetTeamId']),
                'code': str(row['TeamCode']),
                'name': str(row['TeamName']),
                'city': str(row['Team City']),
                'state': str(row['Team State'])
            },
            'event': {
                'division_id': str(row['DivID']),
                'division_number': self.convert_to_native_type(row['DivNum']),
                'division_name': str(row['Division']),
                'meters': self.convert_to_native_type(row['Meters']),
                'distance': str(row['Distance'])
            },
            'performance': {
                'seed_time': {
                    'display': str(row['Seed']),
                    'seconds': self.process_time_string(row['Seed'])
                },
                'acceptance_status': str(row['AcceptanceStatus'])
            },
            'registration': {
                'date_added': str(row['Date Added']),
                'date_updated': str(row['Date Registration Updated']),
                'registered_by': {
                    'name': str(row['Registered by Name']),
                    'email': str(row['Registered by Email'])
                }
            },
            'system_info': {
                'created_at': datetime.now().isoformat(),
                'updated_at': datetime.now().isoformat()
            }
        }

    def upload_to_firestore(self, csv_file):
        """Process CSV file and upload data to Firestore as a meet collection."""
        global meet_date  # Ensure global meet_date is used
        # Read CSV file
        df = pd.read_csv(csv_file)
        print(f"Loaded {len(df)} entries from CSV file")
        
        # Generate meet ID and create meet collection
        meet_id = self.generate_meet_id(csv_file)
        meet_ref = self.db.collection('meet_data_collection').document(meet_id)
        
        # Extract and upload meet metadata
        meet_metadata = self.extract_meet_metadata(df)
        meet_ref.set({
            'meet_id': meet_id,
            'meet_date': meet_date,
            'source_file': Path(csv_file).name,
            **meet_metadata
        })
        
        print(f"Created meet document with ID: {meet_id}")
        
        # Create entries subcollection
        entries_ref = meet_ref.collection('entries')
        
        # Process entries in batches
        batch = self.db.batch()
        batch_count = 0
        total_entries = 0
        
        print("Starting data upload to Firestore...")
        
        # Create a unique entry ID for each row
        for index, row in df.iterrows():
            try:
                entry_id = f"{row['ANetAthleteId']}_{row['Distance']}".replace(" ", "_")
                entry_ref = entries_ref.document(entry_id)
                
                # Format entry data
                entry_data = self.format_entry_data(row)
                
                # Add to batch
                batch.set(entry_ref, entry_data)
                batch_count += 1
                total_entries += 1
                
                if batch_count >= 500:  # Firestore batch limit
                    batch.commit()
                    batch = self.db.batch()
                    batch_count = 0
                    print(f"Committed batch, processed {total_entries} entries so far...")
                
            except Exception as e:
                print(f"Error processing entry {index}: {str(e)}")
                continue
        
        # Commit any remaining documents
        if batch_count > 0:
            batch.commit()
            print(f"Committed final batch")
        
        print(f"Successfully uploaded meet data: {total_entries} entries")
        return True

def process_meets(csv_files):
    """Process multiple meet CSV files."""
    handler = MeetDataHandler()
    
    for csv_file in csv_files:
        print(f"\nProcessing meet file: {csv_file}")
        success = handler.upload_to_firestore(csv_file)
        
        if success:
            print(f"Successfully processed {csv_file}")
        else:
            print(f"Failed to process {csv_file}")

def main():
    global meet_date  # Ensure global meet_date is used
    # List of CSV files to process
    csv_files = ["mock-meet-entries.csv"]  # Add more files as needed
    
    # Get meet date from user
    meet_date_input = input("Please enter the date of the meet (YYYY-MM-DD): ")
    try:
        # Validate date format
        datetime.strptime(meet_date_input, '%Y-%m-%d')
        meet_date = meet_date_input  # Set global meet_date
    except ValueError:
        print("Invalid date format. Please use YYYY-MM-DD format.")
        return False
    
    process_meets(csv_files)

if __name__ == "__main__":
    main()
