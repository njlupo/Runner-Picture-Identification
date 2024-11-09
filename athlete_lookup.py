# athlete_lookup.py
import os
import firebase_admin
from firebase_admin import credentials, firestore, storage
from dotenv import load_dotenv
from datetime import datetime
from typing import Dict, List, Optional, Set
from cachetools import TTLCache, LRUCache
import logging
from pathlib import Path

class AthletePhotoLookup:
    def __init__(self):
        # Setup logging
        self.logger = logging.getLogger(__name__)
        self.setup_logging()
        
        # Initialize caches
        self.meet_cache = TTLCache(maxsize=100, ttl=3600)  # 1 hour cache for meet data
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

    def get_meet_data(self, meet_ref) -> Optional[Dict]:
        """Get cached or fetch meet data."""
        meet_id = meet_ref.id
        if meet_id in self.meet_cache:
            return self.meet_cache[meet_id]
            
        try:
            meet_doc = meet_ref.get()
            if meet_doc.exists:
                meet_data = {
                    'id': meet_id,
                    'name': self.format_meet_name(meet_id),
                    'data': meet_doc.to_dict()
                }
                self.meet_cache[meet_id] = meet_data
                return meet_data
            return None
        except Exception as e:
            self.logger.error(f"Error fetching meet {meet_id}: {str(e)}")
            return None

    def format_meet_name(self, meet_id: str) -> str:
        """Format meet ID into readable name and date."""
        try:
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

    def search_athlete(self, first_name: Optional[str] = None, 
                      last_name: Optional[str] = None, 
                      team_name: Optional[str] = None) -> List[Dict]:
        """Efficient athlete search with caching."""
        try:
            # Create cache key
            cache_key = f"search:{first_name or ''}:{last_name or ''}:{team_name or ''}"
            if cache_key in self.athlete_cache:
                return self.athlete_cache[cache_key]

            # Build query
            query = self.db.collection('athlete_data')
            if last_name:  # Use last name for initial filtering if available
                query = query.where('personal_info.last_name', '>=', last_name.lower())\
                           .where('personal_info.last_name', '<=', last_name.lower() + '\uf8ff')

            athletes = query.stream()
            results = []
            
            # Process athletes
            for athlete in athletes:
                athlete_data = athlete.to_dict()
                
                # Apply filters
                if not self._matches_criteria(athlete_data, first_name, last_name, team_name):
                    continue
                
                athlete_info = self._process_athlete_data(athlete_data)
                if athlete_info:
                    results.append(athlete_info)

            # Cache results
            self.athlete_cache[cache_key] = results
            return results
            
        except Exception as e:
            self.logger.error(f"Error searching for athlete: {str(e)}", exc_info=True)
            return []

    def _matches_criteria(self, athlete_data: Dict, 
                         first_name: Optional[str], 
                         last_name: Optional[str], 
                         team_name: Optional[str]) -> bool:
        """Check if athlete matches search criteria."""
        personal_info = athlete_data.get('personal_info', {})
        team_info = athlete_data.get('team_info', {})
        
        if first_name and first_name.lower() not in personal_info.get('first_name', '').lower():
            return False
        if last_name and last_name.lower() not in personal_info.get('last_name', '').lower():
            return False
        if team_name and team_name.lower() not in team_info.get('team_name', '').lower():
            return False
        
        return True

    def _process_athlete_data(self, athlete_data: Dict) -> Optional[Dict]:
        """Process athlete data with efficient photo handling."""
        try:
            athlete_info = {
                'personal_info': athlete_data.get('personal_info', {}),
                'team_info': athlete_data.get('team_info', {}),
                'meets': []
            }
            
            # Get competition history
            entries = athlete_data.get('competition_history', {}).get('entries', [])
            meet_refs = {entry['meet_ref'] for entry in entries if 'meet_ref' in entry}
            
            # Batch get meet data
            meet_data = {}
            for refs in [list(meet_refs)[i:i+10] for i in range(0, len(meet_refs), 10)]:
                docs = self.db.get_all(refs)
                for doc in docs:
                    if doc.exists:
                        meet_data[doc.id] = {
                            'id': doc.id,
                            'name': self.format_meet_name(doc.id)
                        }
            
            # Process entries
            for entry in entries:
                meet_ref = entry.get('meet_ref')
                if not meet_ref or meet_ref.id not in meet_data:
                    continue
                    
                meet_info = {
                    'meet_id': meet_ref.id,
                    'meet_name': meet_data[meet_ref.id]['name'],
                    'bib_number': entry.get('bib_number', 'Unknown'),
                    'photos': []
                }
                
                # Process photos
                photos = entry.get('photos', [])
                for photo in photos:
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

if __name__ == "__main__":
    main()