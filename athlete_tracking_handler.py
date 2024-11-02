import os
import firebase_admin
from firebase_admin import credentials, firestore
from datetime import datetime
import pytz
from dotenv import load_dotenv

class AthleteTrackingHandler:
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

    def generate_athlete_key(self, athlete_data):
        """Generate a consistent key for athlete matching."""
        first_name = athlete_data['athlete']['first_name'].lower().strip()
        last_name = athlete_data['athlete']['last_name'].lower().strip()
        team_name = athlete_data['team']['name'].lower().strip()
        birthdate = athlete_data['athlete'].get('birthdate', '').strip()
        return f"{first_name}_{last_name}_{team_name}_{birthdate}"

    def find_existing_athlete(self, athlete_key):
        """Check if athlete already exists in the database."""
        athletes_ref = self.db.collection('athlete_data')
        query = athletes_ref.where('athlete_key', '==', athlete_key).limit(1)
        docs = query.get()
        return next(iter(docs), None)

    def parse_date(self, date_str):
        """Parse different date formats and return a date object."""
        try:
            # Try parsing ISO format first
            return datetime.fromisoformat(date_str).date()
        except (ValueError, TypeError):
            try:
                # Try parsing Firebase timestamp format
                # Example: "October 31, 2024 at 2:29:42 PM UTC-4"
                if isinstance(date_str, str) and "at" in date_str:
                    # Parse Firebase timestamp format
                    date_parts = date_str.split(" at ")[0]
                    return datetime.strptime(date_parts, "%B %d, %Y").date()
            except (ValueError, TypeError):
                return None

    def find_photos_by_bib_and_date(self, bib_number, meet_date):
        """Find all photos containing a specific bib number on a specific date."""
        photos = []
        try:
            # Parse meet date
            meet_date_obj = self.parse_date(meet_date)
            if not meet_date_obj:
                print(f"Warning: Could not parse meet date: {meet_date}")
                return photos
            
            # Query the picture_metadata collection
            picture_refs = self.db.collection('picture_metadata').stream()
            
            for doc in picture_refs:
                picture_data = doc.to_dict()
                detections = picture_data.get('detections', [])
                
                # Try multiple date fields
                photo_date = None
                
                # Check all possible date fields
                date_fields = [
                    picture_data.get('d_at'),  # Firebase timestamp
                    picture_data.get('detected_at'),
                    picture_data.get('last_updated'),
                    picture_data.get('processing_timestamp'),
                    picture_data.get('upload_date'),
                    picture_data.get('created_at')
                ]
                
                for date_field in date_fields:
                    if date_field:
                        parsed_date = self.parse_date(date_field)
                        if parsed_date:
                            photo_date = parsed_date
                            break
                
                # Skip if no valid date found
                if not photo_date:
                    print(f"Warning: No valid date found for photo {doc.id}")
                    continue
                
                # Compare dates
                if photo_date == meet_date_obj:
                    # Check bib numbers in detections
                    for detection in detections:
                        if str(detection.get('bib_number', '')) == str(bib_number):
                            photo_ref = self.db.collection('picture_metadata').document(doc.id)
                            photos.append({
                                'photo_id': doc.id,
                                'photo_ref': photo_ref,
                                'storage_path': picture_data.get('storage_path', ''),
                                'confidence': detection.get('confidence', 0),
                                'detected_at': picture_data.get('detected_at'),
                                'upload_date': picture_data.get('upload_date'),
                                'created_at': picture_data.get('created_at'),
                                'd_at': str(picture_data.get('d_at')),
                                'processing_timestamp': picture_data.get('processing_timestamp'),
                                'meet_photo': True
                            })
                            print(f"Found matching photo for bib {bib_number} on {photo_date}")
            
            if not photos:
                print(f"No matching photos found for bib {bib_number} on {meet_date_obj}")
            
            return photos
        except Exception as e:
            print(f"Error finding photos for bib {bib_number} on date {meet_date}: {str(e)}")
            return []

    def format_athlete_data(self, entry_data, meet_id):
        """Format athlete data for new entry."""
        bib_number = entry_data['athlete']['competition_number']
        # Ensure we have a valid meet date
        meet_date = entry_data.get('meet_date')
        if not meet_date:
            meet_date = datetime.now().isoformat()
            print(f"Warning: No meet date found for athlete {entry_data['athlete']['first_name']} {entry_data['athlete']['last_name']}, using current date")
        
        photos = self.find_photos_by_bib_and_date(bib_number, meet_date)
        
        # Create reference to the meet document
        meet_ref = self.db.collection('meet_data_collection').document(meet_id)
        
        return {
            'athlete_key': self.generate_athlete_key(entry_data),
            'personal_info': {
                'first_name': entry_data['athlete']['first_name'],
                'last_name': entry_data['athlete']['last_name'],
                'birthdate': entry_data['athlete'].get('birthdate', ''),
                'gender': entry_data['athlete']['gender'],
            },
            'athlete_id': entry_data['athlete']['id'],
            'team_info': {
                'team_name': entry_data['team']['name'],
                'team_code': entry_data['team']['code'],
                'team_city': entry_data['team']['city'],
                'team_state': entry_data['team']['state']
            },
            'competition_history': {
                'entries': [{
                    'bib_number': bib_number,
                    'date': meet_date,
                    'meet_ref': meet_ref,
                    'photos': photos
                }]
            },
            'system_info': {
                'created_at': datetime.now().isoformat(),
                'last_updated': datetime.now().isoformat(),
                'last_processed_meet': meet_id
            }
        }

    def update_athlete_record(self, doc_ref, entry_data, meet_id):
        """Update existing athlete record with new meet and bib information."""
        bib_number = entry_data['athlete']['competition_number']
        meet_ref = self.db.collection('meet_data_collection').document(meet_id)
        
        # Ensure we have a valid meet date
        meet_date = entry_data.get('meet_date')
        if not meet_date:
            meet_date = datetime.now().isoformat()
            print(f"Warning: No meet date found for athlete {entry_data['athlete']['first_name']} {entry_data['athlete']['last_name']}, using current date")
            
        photos = self.find_photos_by_bib_and_date(bib_number, meet_date)
        
        @firestore.transactional
        def update_in_transaction(transaction, doc_ref, bib_number, meet_ref, meet_date, photos):
            doc = doc_ref.get(transaction=transaction)
            doc_data = doc.to_dict()
            
            # Get existing data
            competition_history = doc_data.get('competition_history', {})
            entries = competition_history.get('entries', [])
            
            # Check if this entry combination already exists
            entry_exists = False
            for entry in entries:
                if (entry.get('bib_number') == bib_number and 
                    entry.get('date') == meet_date and 
                    entry.get('meet_ref').path == meet_ref.path):
                    # Update photos for existing entry
                    if photos:  # Only update if we found matching photos
                        entry['photos'] = photos
                    entry_exists = True
                    break
            
            # Add new entry if it doesn't exist
            if not entry_exists:
                entries.append({
                    'bib_number': bib_number,
                    'date': meet_date,
                    'meet_ref': meet_ref,
                    'photos': photos
                })
            
            # Update the document
            transaction.update(doc_ref, {
                'competition_history.entries': entries,
                'system_info.last_updated': datetime.now().isoformat(),
                'system_info.last_processed_meet': meet_id
            })
            
            return len(entries), sum(len(entry.get('photos', [])) for entry in entries)

        # Start a transaction
        transaction = self.db.transaction()
        return update_in_transaction(transaction, doc_ref, bib_number, meet_ref, meet_date, photos)

    def process_meet_entries(self, meet_id):
        """Process entries from a specific meet in meet_data_collection."""
        try:
            print(f"Processing meet: {meet_id}")
            
            # Get meet entries
            entries_ref = self.db.collection('meet_data_collection').document(meet_id).collection('entries')
            entries = entries_ref.get()
            
            if not entries:
                print(f"No entries found for meet {meet_id}")
                return False
            
            # Track statistics
            new_athletes = 0
            updated_athletes = 0
            total_entries = 0
            processed_athletes = set()  # Track unique athletes in this meet
            
            for entry in entries:
                entry_data = entry.to_dict()
                athlete_id = entry_data['athlete']['id']
                
                # Skip if we've already processed this athlete in this meet
                if athlete_id in processed_athletes:
                    continue
                    
                try:
                    # Generate athlete key for matching
                    athlete_key = self.generate_athlete_key(entry_data)
                    
                    # Check if athlete exists
                    existing_doc = self.find_existing_athlete(athlete_key)
                    
                    if existing_doc:
                        # Update existing athlete
                        doc_ref = self.db.collection('athlete_data').document(existing_doc.id)
                        entry_count, photo_count = self.update_athlete_record(doc_ref, entry_data, meet_id)
                        updated_athletes += 1
                        print(f"Updated athlete: {entry_data['athlete']['first_name']} {entry_data['athlete']['last_name']}")
                        print(f"Stats - Entries: {entry_count}, Photos: {photo_count}")
                    else:
                        # Create new athlete
                        athlete_data = self.format_athlete_data(entry_data, meet_id)
                        self.db.collection('athlete_data').add(athlete_data)
                        new_athletes += 1
                        photo_count = len(athlete_data['competition_history']['entries'][0]['photos'])
                        print(f"Added new athlete: {entry_data['athlete']['first_name']} {entry_data['athlete']['last_name']}")
                        print(f"Initial photos found: {photo_count}")
                    
                    processed_athletes.add(athlete_id)
                    total_entries += 1
                    
                except Exception as e:
                    print(f"Error processing athlete {athlete_id}: {str(e)}")
                    continue
            
            print(f"\nProcessing completed for meet {meet_id}:")
            print(f"New athletes added: {new_athletes}")
            print(f"Existing athletes updated: {updated_athletes}")
            print(f"Total unique athletes processed: {len(processed_athletes)}")
            return True
            
        except Exception as e:
            print(f"Error processing meet data: {str(e)}")
            return False

    def process_all_untracked_meets(self):
        """Process all meets in meet_data_collection that haven't been tracked yet."""
        try:
            # Get all meets
            meets = self.db.collection('meet_data_collection').get()
            
            if not meets:
                print("No meets found in meet_data_collection")
                return
            
            for meet in meets:
                meet_id = meet.id
                print(f"\nChecking meet: {meet_id}")
                
                # Process the meet
                success = self.process_meet_entries(meet_id)
                if success:
                    print(f"Successfully processed meet {meet_id}")
                else:
                    print(f"Failed to process meet {meet_id}")
                
        except Exception as e:
            print(f"Error processing meets: {str(e)}")

def main():
    handler = AthleteTrackingHandler()
    print("\nProcessing meets...")
    handler.process_all_untracked_meets()
    print("Completed all operations")

if __name__ == "__main__":
    main()