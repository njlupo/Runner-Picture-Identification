import os
import firebase_admin
from firebase_admin import credentials, firestore, storage
from dotenv import load_dotenv
from datetime import datetime
from typing import Dict, List, Optional, Set
from cachetools import TTLCache
import logging
from pathlib import Path

class AthletePhotoLookup:
    def __init__(self):
        # Setup logging
        self.logger = logging.getLogger(__name__)
        self.setup_logging()
        
        # Initialize caches
        self.team_cache = TTLCache(maxsize=100, ttl=3600)  # 1 hour cache for team data
        self.photo_url_cache = TTLCache(maxsize=1000, ttl=1800)  # 30 min cache for photo URLs
        self.athlete_cache = TTLCache(maxsize=500, ttl=300)  # 5 min cache for athlete searches
        
        self.initialize_firebase()

    def setup_logging(self):
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
            handlers=[logging.FileHandler('athlete_lookup.log'), logging.StreamHandler()]
        )

    def initialize_firebase(self):
        try:
            if not firebase_admin._apps:
                load_dotenv()
                cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
                firebase_admin.initialize_app(cred, {
                    'projectId': os.getenv('FIREBASE_PROJECT_ID'),
                    'storageBucket': os.getenv('FIREBASE_STORAGE_BUCKET')
                })
            self.db = firestore.client()
            self.bucket = storage.bucket()
        except Exception as e:
            self.logger.error(f"Firebase initialization error: {str(e)}", exc_info=True)
            raise

    def get_cached_url(self, storage_path: str) -> Optional[str]:
        """Get or generate cached signed URL."""
        if storage_path in self.photo_url_cache:
            return self.photo_url_cache[storage_path]
            
        try:
            blob = self.bucket.blob(storage_path)
            url = blob.generate_signed_url(
                version='v4',
                expiration=3600,
                method='GET'
            )
            self.photo_url_cache[storage_path] = url
            return url
        except Exception as e:
            self.logger.error(f"Error generating URL for {storage_path}: {str(e)}")
            return None

    def sanitize_team_name(self, team_name: str) -> str:
        """Sanitize team name for Firestore document ID."""
        sanitized = ''.join(c if c.isalnum() or c in ['-', '_'] else '_' for c in team_name.lower().strip())
        return sanitized or 'unknown_team'

    def generate_athlete_doc_id(self, first_name: str, last_name: str, team_name: str) -> str:
        """Generate athlete document ID matching the tracking handler format."""
        first_name = first_name.lower().strip()
        last_name = last_name.lower().strip()
        team_name = team_name.lower().strip()
        return ''.join(c if c.isalnum() or c == '_' else '_' for c in f"{first_name}_{last_name}_{team_name}")

    def search_athlete(self, first_name: Optional[str] = None, 
                      last_name: Optional[str] = None, 
                      team_name: Optional[str] = None) -> List[Dict]:
        """Search for athletes using the tracking handler structure."""
        try:
            self.logger.info(f"Starting search - First: {first_name}, Last: {last_name}, Team: {team_name}")
            
            # Create cache key
            cache_key = f"search:{first_name or ''}:{last_name or ''}:{team_name or ''}"
            if cache_key in self.athlete_cache:
                return self.athlete_cache[cache_key]

            results = []
            
            # If team name is provided, only search that team
            if team_name:
                sanitized_team = self.sanitize_team_name(team_name)
                if first_name and last_name:
                    # If we have full name and team, we can directly access the document
                    doc_id = self.generate_athlete_doc_id(first_name, last_name, team_name)
                    athlete_ref = self.db.collection('teams').document(sanitized_team)\
                                    .collection('athletes').document(doc_id)
                    athlete_doc = athlete_ref.get()
                    if athlete_doc.exists:
                        athlete_info = self._process_athlete_data(athlete_doc.to_dict())
                        if athlete_info:
                            results.append(athlete_info)
                else:
                    # Search within the team
                    results.extend(self._search_team(sanitized_team, first_name, last_name))
            else:
                # Search all teams
                teams_ref = self.db.collection('teams')
                for team in teams_ref.stream():
                    results.extend(self._search_team(team.id, first_name, last_name))

            self.athlete_cache[cache_key] = results
            return results
            
        except Exception as e:
            self.logger.error(f"Error searching for athlete: {str(e)}", exc_info=True)
            return []

    def _search_team(self, team_id: str, first_name: Optional[str], last_name: Optional[str]) -> List[Dict]:
        """Search for athletes within a team."""
        try:
            athletes_ref = self.db.collection('teams').document(team_id).collection('athletes')
            
            # Build query
            query = athletes_ref
            if last_name:
                query = query.where(filter=firestore.FieldFilter(
                    'personal_info.last_name', '>=', last_name.lower()
                )).where(filter=firestore.FieldFilter(
                    'personal_info.last_name', '<=', last_name.lower() + '\uf8ff'
                ))

            athletes = query.stream()
            results = []
            
            for athlete in athletes:
                athlete_data = athlete.to_dict()
                
                # Apply first name filter if provided
                if first_name:
                    athlete_first_name = athlete_data.get('personal_info', {}).get('first_name', '').lower()
                    if first_name.lower() not in athlete_first_name:
                        continue
                
                athlete_info = self._process_athlete_data(athlete_data)
                if athlete_info:
                    results.append(athlete_info)
                    
            return results
            
        except Exception as e:
            self.logger.error(f"Error searching team {team_id}: {str(e)}")
            return []

    def _process_athlete_data(self, athlete_data: Dict) -> Optional[Dict]:
        """Process athlete data based on the tracking handler structure."""
        try:
            athlete_info = {
                'personal_info': athlete_data.get('personal_info', {}),
                'team_info': athlete_data.get('team_info', {}),
                'meets': []
            }
            
            # Process competition history
            competition_history = athlete_data.get('competition_history', {})
            entries = competition_history.get('entries', [])
            
            for entry in entries:
                meet_info = {
                    'meet_id': entry.get('meetID', ''),
                    'meet_name': self.format_meet_name(entry.get('meetID', '')),
                    'bib_number': entry.get('bib_number', 'Unknown'),
                    'photos': []
                }
                
                # Process photos
                for photo in entry.get('photos', []):
                    storage_path = photo.get('storage_path')
                    if storage_path:
                        url = self.get_cached_url(storage_path)
                        if url:
                            meet_info['photos'].append({
                                'url': url,
                                'confidence': photo.get('confidence', 0),
                                'detected_at': photo.get('detected_at', '')
                            })
                
                athlete_info['meets'].append(meet_info)
            
            return athlete_info
            
        except Exception as e:
            self.logger.error(f"Error processing athlete data: {str(e)}")
            return None

    def format_meet_name(self, meet_id: str) -> str:
        """Format meet ID into readable name and date."""
        try:
            if not meet_id:
                return "Unknown Meet"
                
            parts = meet_id.split('_')
            
            if len(parts) >= 2:
                meet_name = ' '.join(parts[:-1]).title()
                date_str = parts[-1]
                
                if len(date_str) == 8 and date_str.isdigit():
                    date = datetime.strptime(date_str, '%Y%m%d')
                    formatted_date = date.strftime('%-m-%-d-%Y')
                    return f"{meet_name}\n{formatted_date}"
                return f"{meet_name}\n{date_str}"
                
            return meet_id.replace('_', ' ').title()
                
        except Exception as e:
            self.logger.error(f"Error formatting meet name: {str(e)}")
            return meet_id

    def print_athlete_results(self, results: List[Dict]) -> None:
        """Print formatted athlete search results."""
        if not results:
            print("\nNo athletes found matching the search criteria.")
            return
        
        for i, athlete in enumerate(results, 1):
            print(f"\nAthlete {i}:")
            print("=" * 50)
            
            personal_info = athlete['personal_info']
            print(f"Name: {personal_info.get('first_name')} {personal_info.get('last_name')}")
            print(f"Gender: {personal_info.get('gender', 'Not specified')}")
            
            team_info = athlete['team_info']
            print(f"Team: {team_info.get('team_name')} "
                  f"({team_info.get('team_city')}, {team_info.get('team_state')})")
            
            if athlete['meets']:
                print("\nCompetition History:")
                print("-" * 40)
                
                for meet in athlete['meets']:
                    print(f"\nMeet: {meet['meet_name']}")
                    print(f"Bib Number: {meet['bib_number']}")
                    print(f"Photos: {len(meet['photos'])}")
                    
                    for j, photo in enumerate(meet['photos'], 1):
                        print(f"  {j}. Confidence: {photo['confidence']:.2f}")

def main():
    lookup = AthletePhotoLookup()
    
    while True:
        print("\nAthlete Photo Lookup")
        print("=" * 50)
        print("Enter search criteria (press Enter to skip):")
        
        first_name = input("First Name: ").strip()
        last_name = input("Last Name: ").strip()
        team_name = input("Team Name: ").strip()
        
        if not any([first_name, last_name, team_name]):
            print("\nPlease provide at least one search criterion.")
            continue
        
        print("\nSearching...")
        results = lookup.search_athlete(first_name, last_name, team_name)
        lookup.print_athlete_results(results)
        
        if input("\nSearch again? (y/n): ").lower() != 'y':
            break

# Modify athlete_lookup.py to add this at the bottom:

if __name__ == "__main__":
    import sys
    import json
    
    # Get search params from command line args
    first_name = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != '' else None
    last_name = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '' else None
    team_name = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != '' else None
    
    lookup = AthletePhotoLookup()
    results = lookup.search_athlete(first_name, last_name, team_name)
    print(json.dumps(results))