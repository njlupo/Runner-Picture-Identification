# athlete_tracking_handler.py
import os
import firebase_admin
from firebase_admin import credentials, firestore, storage  # Changed this line
from datetime import datetime
from typing import Dict, List, Optional, Set, Tuple
from dataclasses import dataclass
import logging
from pathlib import Path
from dotenv import load_dotenv
from cachetools import TTLCache
from collections import defaultdict

@dataclass
class ProcessingStats:
    new_athletes: int = 0
    updated_athletes: int = 0
    total_entries: int = 0
    processed_teams: Set[str] = None
    processed_athletes: Set[str] = None
    
    def __post_init__(self):
        if self.processed_teams is None:
            self.processed_teams = set()
        if self.processed_athletes is None:
            self.processed_athletes = set()

class TeamBasedAthleteTrackingHandler:
    def __init__(self):
        # Setup logging
        self.logger = logging.getLogger(__name__)
        self.setup_logging()
        
        # Initialize Firebase
        self.initialize_firebase()
        
        self.bucket = storage.bucket()
        # Initialize caches
        self.meet_cache = TTLCache(maxsize=100, ttl=3600)  # 1 hour cache
        self.athlete_cache = TTLCache(maxsize=1000, ttl=300)  # 5 min cache
        self.photo_cache = TTLCache(maxsize=500, ttl=1800)  # 30 min cache
        
        # Batch settings
        self.BATCH_SIZE = 500

    def setup_logging(self):
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
            handlers=[logging.FileHandler('athlete_tracking.log'), logging.StreamHandler()]
        )

    def initialize_firebase(self):
        try:
            if not firebase_admin._apps:
                load_dotenv()
                
                # Get Firebase configurations with storage bucket
                project_id = os.getenv('FIREBASE_PROJECT_ID')
                storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
                
                if not all([project_id, storage_bucket]):
                    raise ValueError("Missing required environment variables")
                
                cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
                firebase_admin.initialize_app(cred, {
                    'projectId': project_id,
                    'storageBucket': storage_bucket  # Add this line
                })
            
            self.db = firestore.client()
            self.bucket = storage.bucket()
            
        except Exception as e:
            self.logger.error(f"Firebase initialization error: {str(e)}", exc_info=True)
            raise
    def batch_get_photos(self, bib_meet_pairs: List[Tuple[str, str]]) -> Dict[str, List[Dict]]:
        """Efficiently get photos for multiple bib numbers and meets."""
        results = {}
        try:
            # Group by meet for efficient querying
            meet_groups = {}
            for bib_number, meet_id in bib_meet_pairs:
                if meet_id not in meet_groups:
                    meet_groups[meet_id] = set()
                meet_groups[meet_id].add(bib_number)
            
            # Process each meet's photos
            for meet_id, bib_numbers in meet_groups.items():
                self.logger.info(f"Processing meet {meet_id} for bib numbers: {bib_numbers}")
                
                # Get all images for this meet
                photos_ref = self.db.collection('picture_metadata').document(meet_id).collection('images')
                photos = photos_ref.stream()
                
                for photo_doc in photos:
                    photo_data = photo_doc.to_dict()
                    detections = photo_data.get('detections', [])
                    
                    # Check each detection in the array
                    for detection in detections:
                        bib_number = str(detection.get('bib_number', ''))
                        if bib_number in bib_numbers:
                            key = f"{bib_number}_{meet_id}"
                            if key not in results:
                                results[key] = []
                            
                            storage_path = photo_data.get('storage_path')
                            if storage_path:
                                try:
                                    blob = self.bucket.get_blob(storage_path)
                                    if blob:
                                        try:
                                            blob.make_public()
                                        except Exception as e:
                                            self.logger.warning(f"Could not make blob public: {str(e)}")
                                        
                                        photo_info = {
                                            'photo_id': photo_doc.id,
                                            'storage_path': storage_path,
                                            'public_url': blob.public_url if hasattr(blob, 'public_url') else None,
                                            'confidence': detection.get('confidence', 0),
                                            'detected_at': photo_data.get('detected_at', ''),
                                            'meet_photo': True,
                                            'meet_id': meet_id,
                                            'bib_number': bib_number,
                                            'image_name': photo_data.get('image_name')
                                        }
                                        results[key].append(photo_info)
                                        self.logger.info(f"Added photo for bib {bib_number}: {photo_info}")
                                except Exception as e:
                                    self.logger.error(f"Error processing storage path {storage_path}: {str(e)}")
                    
                self.logger.info(f"Found photos for meet {meet_id}: {results}")
                
            return results
            
        except Exception as e:
            self.logger.error(f"Error batch getting photos: {str(e)}", exc_info=True)
            return results
    def _process_team_entries(self, team_name: str, entries: List[Dict], meet_id: str) -> None:
        """Process all entries for a team efficiently."""
        try:
            # Get all athlete IDs
            athlete_doc_ids = [
                self.generate_athlete_doc_id(entry) for entry in entries
            ]
            
            # Batch get existing athletes
            athlete_refs = [
                self.db.collection('teams').document(team_name)
                    .collection('athletes').document(doc_id)
                for doc_id in athlete_doc_ids
            ]
            
            existing_docs = {}
            for i in range(0, len(athlete_refs), 10):  # Firestore limit
                batch = athlete_refs[i:i+10]
                docs = self.db.get_all(batch)
                for doc in docs:
                    if doc.exists:
                        existing_docs[doc.id] = doc
            
            # Get photos in batch
            bib_meet_pairs = [
                (str(entry['athlete']['competition_number']), meet_id)
                for entry in entries
            ]
            photos_by_bib = self.batch_get_photos(bib_meet_pairs)
            
            # Prepare batch writes
            batch = self.db.batch()
            count = 0
            
            for entry, doc_id in zip(entries, athlete_doc_ids):
                try:
                    bib_number = str(entry['athlete']['competition_number'])
                    photos = photos_by_bib.get(f"{bib_number}_{meet_id}", [])
                    
                    if doc_id in existing_docs:
                        # Update existing athlete
                        self._update_athlete_in_batch(
                            batch,
                            existing_docs[doc_id],
                            entry,
                            meet_id,
                            photos
                        )
                    else:
                        # Create new athlete
                        self._create_athlete_in_batch(
                            batch,
                            team_name,
                            doc_id,
                            entry,
                            meet_id,
                            photos
                        )
                    
                    count += 1
                    if count >= self.BATCH_SIZE:
                        batch.commit()
                        batch = self.db.batch()
                        count = 0
                        
                except Exception as e:
                    self.logger.error(f"Error processing entry: {str(e)}", exc_info=True)
                    continue
            
            # Commit remaining updates
            if count > 0:
                batch.commit()
                
        except Exception as e:
            self.logger.error(f"Error processing team entries: {str(e)}", exc_info=True)

    def process_all_untracked_meets(self) -> None:
        """Process all untracked meets efficiently."""
        try:
            # Get all meets from meet_data_collection
            meets = list(self.db.collection('meet_data_collection').stream())
            
            if not meets:
                self.logger.info("No meets found in meet_data_collection")
                return
            
            total_meets = len(meets)
            self.logger.info(f"Found {total_meets} meets to process")
            
            for index, meet in enumerate(meets, 1):
                meet_id = meet.id
                self.logger.info(f"\nProcessing meet {index}/{total_meets}: {meet_id}")
                
                try:
                    # Process the meet's entries
                    if self.process_meet_entries(meet_id):
                        self.logger.info(f"Successfully processed meet {meet_id}")
                    else:
                        self.logger.warning(f"No entries found for meet {meet_id}")
                        
                except Exception as e:
                    self.logger.error(f"Error processing meet {meet_id}: {str(e)}", exc_info=True)
                    continue
            
        except Exception as e:
            self.logger.error(f"Error processing meets: {str(e)}", exc_info=True)
            raise

    def process_meet_entries(self, meet_id: str) -> bool:
        """Process meet entries efficiently."""
        try:
            self.logger.info(f"Processing meet: {meet_id}")
            
            # Get all entries
            entries = list(self.db.collection('meet_data_collection')
                             .document(meet_id)
                             .collection('entries')
                             .stream())
            
            if not entries:
                self.logger.info(f"No entries found for meet {meet_id}")
                return False
            
            # Convert to list of dicts and process in batches
            entries_data = [entry.to_dict() for entry in entries]
            for i in range(0, len(entries_data), self.BATCH_SIZE):
                batch = entries_data[i:i + self.BATCH_SIZE]
                self.batch_process_athletes(batch, meet_id)
            
            return True
            
        except Exception as e:
            self.logger.error(f"Error processing meet entries: {str(e)}", exc_info=True)
            return False
    def batch_process_athletes(self, entries: List[Dict], meet_id: str) -> None:
        """Process multiple athletes in batch."""
        try:
            # Debug logging
            self.logger.info(f"Processing {len(entries)} entries for meet {meet_id}")
            
            # Group entries by team
            team_entries = defaultdict(list)
            for entry in entries:
                team_name = self.sanitize_team_name(entry.get('team', {}).get('name', 'unknown'))
                team_entries[team_name].append(entry)
            
            # Debug logging
            self.logger.info(f"Grouped entries into {len(team_entries)} teams")
            
            # Process each team's entries
            for team_name, team_entries_list in team_entries.items():
                self.logger.info(f"Processing {len(team_entries_list)} entries for team {team_name}")
                self._process_team_entries(team_name, team_entries_list, meet_id)
                
        except Exception as e:
            self.logger.error(f"Error in batch processing: {str(e)}", exc_info=True)

    def generate_athlete_doc_id(self, athlete_data: Dict) -> str:
        first_name = athlete_data['athlete']['first_name'].lower().strip()
        last_name = athlete_data['athlete']['last_name'].lower().strip()
        team_name = athlete_data['team']['name'].lower().strip()
        return ''.join(c if c.isalnum() or c == '_' else '_' for c in f"{first_name}_{last_name}_{team_name}")

    # def generate_athlete_key(self, athlete_data: Dict) -> str:
    #     first_name = athlete_data['athlete']['first_name'].lower().strip()
    #     last_name = athlete_data['athlete']['last_name'].lower().strip()
    #     team_name = athlete_data['team']['name'].lower().strip()
    #     birthdate = athlete_data['athlete'].get('birthdate', '').strip()
    #     return f"{first_name}_{last_name}_{team_name}_{birthdate}"

    def generate_athlete_key(self, athlete_data: Dict) -> str:
    # Safely get nested values with .get() and handle None cases
        athlete = athlete_data.get('athlete', {})
        team = athlete_data.get('team', {})
        
        # Get individual fields with defaults
        first_name = (athlete.get('first_name') or '').lower().strip()
        last_name = (athlete.get('last_name') or '').lower().strip()
        team_name = (team.get('name') or '').lower().strip()
        birthdate = (athlete.get('birthdate') or '').strip()
        
        return f"{first_name}_{last_name}_{team_name}_{birthdate}"


    def sanitize_team_name(self, team_name: str) -> str:
        sanitized = ''.join(c if c.isalnum() or c in ['-', '_'] else '_' for c in team_name.lower().strip())
        return sanitized or 'unknown_team'

    def _update_athlete_in_batch(self, batch, doc, entry_data: Dict, 
                               meet_id: str, photos: List[Dict]) -> None:
        """Update existing athlete document in batch."""
        try:
            doc_data = doc.to_dict()
            competition_history = doc_data.get('competition_history', {})
            entries = competition_history.get('entries', [])
            
            bib_number = entry_data['athlete']['competition_number']
            meet_ref = self.db.collection('meet_data_collection').document(meet_id)
            
            # Update or add entry
            entry_exists = False
            for entry in entries:
                if (entry.get('bib_number') == bib_number and 
                    entry.get('meet_id') == meet_id):
                    entry['photos'] = photos
                    entry_exists = True
                    break
            
            if not entry_exists:
                entries.append({
                    'bib_number': bib_number,
                    'meet_id': meet_id,
                    'meet_ref': meet_ref,
                    'photos': photos
                })
            
            # Update document in batch
            batch.update(doc.reference, {
                'competition_history.entries': entries,
                'system_info.last_updated': datetime.now().isoformat(),
                'system_info.last_processed_meet': meet_id
            })
            
        except Exception as e:
            self.logger.error(f"Error updating athlete in batch: {str(e)}", exc_info=True)

    def _create_athlete_in_batch(self, batch, team_name: str, doc_id: str, 
                               entry_data: Dict, meet_id: str, photos: List[Dict]) -> None:
        """Create new athlete document in batch."""
        try:
            athlete_data = {
                'athlete_key': self.generate_athlete_key(entry_data),
                'doc_id': doc_id,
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
                        'bib_number': entry_data['athlete']['competition_number'],
                        'meet_id': meet_id,
                        'meet_ref': self.db.collection('meet_data_collection').document(meet_id),
                        'photos': photos
                    }]
                },
                'system_info': {
                    'created_at': datetime.now().isoformat(),
                    'last_updated': datetime.now().isoformat(),
                    'last_processed_meet': meet_id
                }
            }
            
            doc_ref = self.db.collection('teams').document(team_name)\
                         .collection('athletes').document(doc_id)
            batch.set(doc_ref, athlete_data)
            
        except Exception as e:
            self.logger.error(f"Error creating athlete in batch: {str(e)}", exc_info=True)

def main():
    try:
        handler = TeamBasedAthleteTrackingHandler()
        handler.logger.info("\nStarting athlete tracking process...")
        handler.process_all_untracked_meets()
        handler.logger.info("Successfully completed all operations")
    except Exception as e:
        logging.error(f"Error in main: {str(e)}", exc_info=True)
        print("\nFailed to process meets. Check logs for details.")

if __name__ == "__main__":
    main()