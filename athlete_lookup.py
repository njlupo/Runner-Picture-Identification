import os
import firebase_admin
from firebase_admin import credentials, firestore, storage
from dotenv import load_dotenv
from datetime import datetime

class AthletePhotoLookup:
    def __init__(self):
        # Load environment variables
        load_dotenv()
        
        # Get Firebase configurations
        firebase_project_id = os.getenv('FIREBASE_PROJECT_ID')
        firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
        
        # Initialize Firebase if not already initialized
        try:
            app = firebase_admin.get_app()
        except ValueError:
            cred = credentials.Certificate("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
            firebase_admin.initialize_app(cred, {
                'projectId': firebase_project_id,
                'storageBucket': firebase_storage_bucket
            })
        
        # Initialize Firestore and Storage
        self.db = firestore.client()
        self.bucket = storage.bucket()

    def format_meet_name(self, meet_id):
        """Format meet ID into readable name and date."""
        try:
            # Split the meet ID by underscore
            parts = meet_id.split('_')
            
            if len(parts) >= 2:
                # Get the meet name (everything except the last part)
                meet_name = ' '.join(parts[:-1]).title()
                
                # Get the date part (last part)
                date_str = parts[-1]
                
                # Parse the date if it's in the expected format (YYYYMMDD)
                if len(date_str) == 8 and date_str.isdigit():
                    try:
                        date = datetime.strptime(date_str, '%Y%m%d')
                        formatted_date = date.strftime('%-m-%-d-%Y')  # Format as M-D-YYYY
                        return f"{meet_name}\n{formatted_date}"
                    except ValueError:
                        # If date parsing fails, return the original string with basic formatting
                        return f"{meet_name}\n{date_str}"
                else:
                    # If the date part doesn't match expected format
                    return f"{meet_name}\n{date_str}"
            else:
                # If there's no underscore, just return the formatted meet ID
                return meet_id.replace('_', ' ').title()
                
        except Exception as e:
            print(f"Error formatting meet name: {str(e)}")
            return meet_id

    def search_athlete(self, first_name=None, last_name=None, team_name=None):
        """
        Search for athletes based on name and optional team name.
        Case-insensitive search that returns a list of matching athletes with their photos.
        """
        try:
            # Get all athlete documents first
            athletes = self.db.collection('athlete_data').stream()
            results = []
            
            for athlete in athletes:
                athlete_data = athlete.to_dict()
                personal_info = athlete_data.get('personal_info', {})
                team_info = athlete_data.get('team_info', {})
                
                # Perform case-insensitive matching
                matches = True
                if first_name:
                    athlete_first_name = personal_info.get('first_name', '').lower()
                    if first_name.lower() not in athlete_first_name:
                        matches = False
                        
                if last_name and matches:
                    athlete_last_name = personal_info.get('last_name', '').lower()
                    if last_name.lower() not in athlete_last_name:
                        matches = False
                        
                if team_name and matches:
                    athlete_team_name = team_info.get('team_name', '').lower()
                    if team_name.lower() not in athlete_team_name:
                        matches = False
                
                if not matches:
                    continue
                
                # Format athlete information
                athlete_info = {
                    'personal_info': personal_info,
                    'team_info': team_info,
                    'meets': []
                }
                
                # Process competition history
                competition_history = athlete_data.get('competition_history', {})
                entries = competition_history.get('entries', [])
                
                for entry in entries:
                    meet_ref = entry.get('meet_ref')
                    if meet_ref:
                        try:
                            meet_doc = meet_ref.get()
                            formatted_meet_name = self.format_meet_name(meet_doc.id)
                            
                            meet_info = {
                                'meet_id': meet_doc.id,
                                'meet_name': formatted_meet_name,
                                'bib_number': entry.get('bib_number', 'Unknown'),
                                'photos': []
                            }
                            
                            # Process photos
                            photos = entry.get('photos', [])
                            for photo in photos:
                                storage_path = photo.get('storage_path')
                                if storage_path:
                                    # Generate signed URL for photo access
                                    blob = self.bucket.blob(storage_path)
                                    url = blob.generate_signed_url(
                                        version='v4',
                                        expiration=3600,  # URL expires in 1 hour
                                        method='GET'
                                    )
                                    
                                    photo_info = {
                                        'url': url,
                                        'confidence': photo.get('confidence', 0),
                                        'detected_at': photo.get('detected_at', '')
                                    }
                                    meet_info['photos'].append(photo_info)
                            
                            athlete_info['meets'].append(meet_info)
                            
                        except Exception as e:
                            print(f"Error processing meet reference: {str(e)}")
                            continue
                
                results.append(athlete_info)
            
            return results
            
        except Exception as e:
            print(f"Error searching for athlete: {str(e)}")
            return []

    def print_athlete_results(self, results):
        """Print formatted athlete search results."""
        if not results:
            print("No athletes found matching the search criteria.")
            return
        
        for i, athlete in enumerate(results, 1):
            print(f"\nAthlete {i}:")
            print("=" * 50)
            
            # Personal Information
            personal_info = athlete['personal_info']
            print(f"Name: {personal_info.get('first_name')} {personal_info.get('last_name')}")
            print(f"Gender: {personal_info.get('gender', 'Not specified')}")
            
            # Team Information
            team_info = athlete['team_info']
            print(f"Team: {team_info.get('team_name')} ({team_info.get('team_city')}, {team_info.get('team_state')})")
            
            # Competition History
            print("\nCompetition History:")
            print("-" * 40)
            
            for meet in athlete['meets']:
                print(f"\nMeet: {meet['meet_name']}")
                print(f"Bib Number: {meet['bib_number']}")
                print(f"Number of Photos: {len(meet['photos'])}")
                
                if meet['photos']:
                    print("Photos:")
                    for j, photo in enumerate(meet['photos'], 1):
                        print(f"  {j}. Confidence: {photo['confidence']:.2f}")
                        print(f"     URL: {photo['url']}")
                        if photo['detected_at']:
                            print(f"     Detected at: {photo['detected_at']}")

def main():
    lookup = AthletePhotoLookup()
    
    while True:
        print("\nAthlete Photo Lookup")
        print("=" * 50)
        print("Enter search criteria (press Enter to skip):")
        print("Note: Searches are case-insensitive and support partial matches")
        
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