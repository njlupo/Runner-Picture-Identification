import os
import firebase_admin
from firebase_admin import credentials, firestore
from datetime import datetime
import pytz
from dotenv import load_dotenv
import traceback

class TeamBasedAthleteTrackingHandler:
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

    def generate_athlete_doc_id(self, athlete_data):
        """Generate document ID for athlete using name_team format."""
        first_name = athlete_data['athlete']['first_name'].lower().strip()
        last_name = athlete_data['athlete']['last_name'].lower().strip()
        team_name = athlete_data['team']['name'].lower().strip()
        
        # Create a sanitized document ID
        doc_id = f"{first_name}_{last_name}_{team_name}"
        return ''.join(c if c.isalnum() or c == '_' else '_' for c in doc_id)

    def generate_athlete_key(self, athlete_data):
        """Generate a consistent key for athlete matching."""
        first_name = athlete_data['athlete']['first_name'].lower().strip()
        last_name = athlete_data['athlete']['last_name'].lower().strip()
        team_name = athlete_data['team']['name'].lower().strip()
        birthdate = athlete_data['athlete'].get('birthdate', '').strip()
        return f"{first_name}_{last_name}_{team_name}_{birthdate}"

    def sanitize_team_name(self, team_name):
        """Sanitize team name for use as collection ID."""
        sanitized = ''.join(c if c.isalnum() or c in ['-', '_'] else '_' for c in team_name.lower().strip())
        return sanitized or 'unknown_team'

    def find_existing_athlete(self, athlete_data):
        """Check if athlete already exists based on name_team combination."""
        try:
            team_name = self.sanitize_team_name(athlete_data['team']['name'])
            athlete_doc_id = self.generate_athlete_doc_id(athlete_data)
            
            doc_ref = self.db.collection('teams').document(team_name)\
                          .collection('athletes').document(athlete_doc_id)
            doc = doc_ref.get()
            
            return doc if doc.exists else None
        except Exception as e:
            print(f"Error in find_existing_athlete: {str(e)}")
            print(traceback.format_exc())
            return None

    def find_photos_by_bib_and_meetid(self, bib_number, meetid):
        """Find all photos containing a specific bib number for a specific meet ID."""
        photos = []
        try:
            photo_query = self.db.collection('picture_metadata')\
                .where('meet_id', '==', meetid)\
                .stream()
            
            for doc in photo_query:
                picture_data = doc.to_dict()
                detections = picture_data.get('detections', [])
                
                for detection in detections:
                    if str(detection.get('bib_number', '')) == str(bib_number):
                        photo_ref = self.db.collection('picture_metadata').document(doc.id)
                        photos.append({
                            'photo_id': doc.id,
                            'photo_ref': photo_ref,
                            'storage_path': picture_data.get('storage_path', ''),
                            'confidence': detection.get('confidence', 0),
                            'detected_at': picture_data.get('detected_at', ''),
                            'meet_photo': True
                        })
            return photos
        except Exception as e:
            print(f"Error finding photos: {str(e)}")
            print(traceback.format_exc())
            return []

    def format_athlete_data(self, entry_data, meet_id):
        """Format athlete data for new entry."""
        try:
            bib_number = entry_data['athlete']['competition_number']
            
            meet_doc = self.db.collection('meet_data_collection').document(meet_id).get()
            meet_data = meet_doc.to_dict()
            meetid = meet_data.get('meetID', meet_id)
            
            photos = self.find_photos_by_bib_and_meetid(bib_number, meetid)
            meet_ref = self.db.collection('meet_data_collection').document(meet_id)
            
            return {
                'athlete_key': self.generate_athlete_key(entry_data),
                'doc_id': self.generate_athlete_doc_id(entry_data),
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
                        'meetID': meetid,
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
        except Exception as e:
            print(f"Error in format_athlete_data: {str(e)}")
            print(traceback.format_exc())
            raise

    def update_athlete_record(self, doc_ref, entry_data, meet_id):
        """Update existing athlete record with new meet and bib information."""
        try:
            bib_number = entry_data['athlete']['competition_number']
            meet_ref = self.db.collection('meet_data_collection').document(meet_id)
            
            meet_doc = meet_ref.get()
            meet_data = meet_doc.to_dict()
            meetid = meet_data.get('meetID', meet_id)
            
            photos = self.find_photos_by_bib_and_meetid(bib_number, meetid)
            
            @firestore.transactional
            def update_in_transaction(transaction, doc_ref, bib_number, meet_ref, meetid, photos):
                doc = doc_ref.get(transaction=transaction)
                doc_data = doc.to_dict()
                
                competition_history = doc_data.get('competition_history', {})
                entries = competition_history.get('entries', [])
                
                entry_exists = False
                for entry in entries:
                    if (entry.get('bib_number') == bib_number and 
                        entry.get('meetID') == meetid and 
                        entry.get('meet_ref').path == meet_ref.path):
                        if photos:
                            entry['photos'] = photos
                        entry_exists = True
                        break
                
                if not entry_exists:
                    entries.append({
                        'bib_number': bib_number,
                        'meetID': meetid,
                        'meet_ref': meet_ref,
                        'photos': photos
                    })
                
                transaction.update(doc_ref, {
                    'competition_history.entries': entries,
                    'system_info.last_updated': datetime.now().isoformat(),
                    'system_info.last_processed_meet': meet_id
                })
                
                return len(entries), sum(len(entry.get('photos', [])) for entry in entries)

            transaction = self.db.transaction()
            return update_in_transaction(transaction, doc_ref, bib_number, meet_ref, meetid, photos)
            
        except Exception as e:
            print(f"Error in update_athlete_record: {str(e)}")
            print(traceback.format_exc())
            return 0, 0

    def ensure_team_document_exists(self, team_data):
        """Ensure team document exists in teams collection."""
        try:
            team_name = self.sanitize_team_name(team_data['name'])
            team_ref = self.db.collection('teams').document(team_name)
            
            if not team_ref.get().exists:
                team_ref.set({
                    'name': team_data['name'],
                    'code': team_data['code'],
                    'city': team_data['city'],
                    'state': team_data['state'],
                    'created_at': datetime.now().isoformat(),
                    'last_updated': datetime.now().isoformat()
                })
            return team_ref
        except Exception as e:
            print(f"Error ensuring team document: {str(e)}")
            print(traceback.format_exc())
            return None

    def process_meet_entries(self, meet_id):
        """Process entries from a specific meet in meet_data_collection."""
        try:
            print(f"Processing meet: {meet_id}")
            
            entries_ref = self.db.collection('meet_data_collection').document(meet_id).collection('entries')
            entries = entries_ref.get()
            
            if not entries:
                print(f"No entries found for meet {meet_id}")
                return False
            
            stats = {
                'new_athletes': 0,
                'updated_athletes': 0,
                'total_entries': 0,
                'processed_teams': set(),
                'processed_athletes': set()
            }
            
            for entry in entries:
                entry_data = entry.to_dict()
                athlete_id = entry_data['athlete']['id']
                
                if athlete_id in stats['processed_athletes']:
                    continue
                    
                try:
                    # Ensure team document exists
                    team_ref = self.ensure_team_document_exists(entry_data['team'])
                    if not team_ref:
                        continue

                    # Generate document ID for the athlete
                    athlete_doc_id = self.generate_athlete_doc_id(entry_data)
                    team_name = self.sanitize_team_name(entry_data['team']['name'])
                    
                    # Check if athlete exists
                    existing_doc = self.find_existing_athlete(entry_data)
                    
                    if existing_doc:
                        # Update existing athlete
                        doc_ref = self.db.collection('teams').document(team_name)\
                                     .collection('athletes').document(athlete_doc_id)
                        entry_count, photo_count = self.update_athlete_record(doc_ref, entry_data, meet_id)
                        stats['updated_athletes'] += 1
                        print(f"Updated athlete: {entry_data['athlete']['first_name']} {entry_data['athlete']['last_name']} (Team: {team_name})")
                    else:
                        # Create new athlete with specific document ID
                        athlete_data = self.format_athlete_data(entry_data, meet_id)
                        self.db.collection('teams').document(team_name)\
                            .collection('athletes').document(athlete_doc_id).set(athlete_data)
                        stats['new_athletes'] += 1
                        print(f"Added new athlete: {entry_data['athlete']['first_name']} {entry_data['athlete']['last_name']} (Team: {team_name})")
                    
                    stats['processed_athletes'].add(athlete_id)
                    stats['processed_teams'].add(team_name)
                    stats['total_entries'] += 1
                    
                except Exception as e:
                    print(f"Error processing athlete {athlete_id}: {str(e)}")
                    print(traceback.format_exc())
                    continue
            
            print(f"\nProcessing completed for meet {meet_id}:")
            print(f"New athletes added: {stats['new_athletes']}")
            print(f"Existing athletes updated: {stats['updated_athletes']}")
            print(f"Total unique athletes processed: {len(stats['processed_athletes'])}")
            print(f"Total teams processed: {len(stats['processed_teams'])}")
            return True
            
        except Exception as e:
            print(f"Error processing meet data: {str(e)}")
            print(traceback.format_exc())
            return False

    def process_all_untracked_meets(self):
        """Process all meets in meet_data_collection that haven't been tracked yet."""
        try:
            meets = self.db.collection('meet_data_collection').get()
            
            if not meets:
                print("No meets found in meet_data_collection")
                return
            
            for meet in meets:
                meet_id = meet.id
                print(f"\nChecking meet: {meet_id}")
                
                success = self.process_meet_entries(meet_id)
                if success:
                    print(f"Successfully processed meet {meet_id}")
                else:
                    print(f"Failed to process meet {meet_id}")
                
        except Exception as e:
            print(f"Error processing meets: {str(e)}")
            print(traceback.format_exc())

def main():
    handler = TeamBasedAthleteTrackingHandler()
    print("\nProcessing meets...")
    handler.process_all_untracked_meets()
    print("Completed all operations")

if __name__ == "__main__":
    main()