import os
import pandas as pd
import numpy as np
from firebase_admin import credentials, firestore, storage
from datetime import datetime
from typing import Dict, List, Optional, Set, Any, Tuple
from dataclasses import dataclass
from pathlib import Path
import logging
from collections import defaultdict
import firebase_admin
from functools import lru_cache
from dotenv import load_dotenv

@dataclass
class MeetStats:
    total_entries: int = 0
    total_athletes: int = 0
    total_teams: int = 0
    divisions: Set[str] = None
    events: Set[str] = None
    team_stats: Dict[str, Dict] = None
    
    def __post_init__(self):
        if self.divisions is None:
            self.divisions = set()
        if self.events is None:
            self.events = set()
        if self.team_stats is None:
            self.team_stats = defaultdict(lambda: {
                'athlete_count': 0,
                'entry_count': 0,
                'divisions': set(),
                'events': set()
            })

class OptimizedMeetDataHandler:
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        self.setup_logging()
        
        # Initialize configurations
        self.BATCH_SIZE = 500
        self._load_config()
        self._initialize_firebase()
        
        # Get meet information
        self.meet_name = input("Enter the meet name: ").strip()
        self.meet_date = input("Enter the meet date (YYYYMMDD): ").strip()
        self.file_path = input("Enter the file path: ").strip()
        self.file_name = Path(self.file_path).name
        
        # Set up meet identifiers
        self.meet_id = self._generate_meet_id()
        self.picture_folder_name = f"{self.meet_name.lower().replace(' ', '_')}_{self.meet_date}"
        self.picture_folder_path = f"{self.storage_bucket}/{self.picture_folder_name}"

    def setup_logging(self):
        """Configure logging with proper formatting."""
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
            handlers=[
                logging.FileHandler('meet_processing.log'),
                logging.StreamHandler()
            ]
        )

    def _load_config(self):
        """Load configuration from environment variables."""
        load_dotenv()
        self.project_id = os.getenv('FIREBASE_PROJECT_ID')
        self.storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
        if not all([self.project_id, self.storage_bucket]):
            raise ValueError("Missing required environment variables")

    def _initialize_firebase(self):
        """Initialize Firebase with error handling."""
        try:
            firebase_admin.get_app()
        except ValueError:
            cred_path = Path("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
            if not cred_path.exists():
                raise FileNotFoundError(f"Firebase credentials not found at {cred_path}")
            
            cred = credentials.Certificate(str(cred_path))
            firebase_admin.initialize_app(cred, {
                'projectId': self.project_id,
                'storageBucket': self.storage_bucket
            })
        self.db = firestore.client()
        self.bucket = storage.bucket()

    def _generate_meet_id(self) -> str:
        """Generate a consistent meet ID."""
        base_name = Path(self.file_path).stem.lower()
        base_name = ''.join(e for e in base_name if e.isalnum())
        return f"{base_name}_{self.meet_date}"

    @staticmethod
    def _safe_convert(value: Any) -> Any:
        """Safely convert pandas/numpy types to native Python types."""
        if pd.isna(value):
            return None
        if isinstance(value, (np.integer, pd.Int64Dtype)):
            return int(value)
        if isinstance(value, (np.floating, float)):
            return float(value) if not np.isnan(value) else None
        if isinstance(value, (np.bool_)):
            return bool(value)
        if isinstance(value, (np.ndarray, pd.Series)):
            return [OptimizedMeetDataHandler._safe_convert(x) for x in value if pd.notna(x)]
        return str(value) if value is not None else None

    def _process_time(self, time_str: str) -> Optional[float]:
        """Convert time string to seconds with validation."""
        try:
            if pd.isna(time_str):
                return None
            if ':' in str(time_str):
                minutes, seconds = time_str.split(':')
                return float(minutes) * 60 + float(seconds)
            return float(time_str)
        except (ValueError, AttributeError):
            return None

    def _format_entry_data(self, row: pd.Series) -> Dict[str, Any]:
        """Format a single entry with complete data."""
        try:
            return {
                'meet_info': {
                    'meet_id': self.meet_id,
                    'meet_date': self.meet_date,
                    'name': self.meet_name,
                    'picture_folder': self.picture_folder_name
                },
                'athlete': {
                    'id': self._safe_convert(row['ANetAthleteId']),
                    'first_name': self._safe_convert(row['FirstName']),
                    'last_name': self._safe_convert(row['LastName']),
                    'grade': self._safe_convert(row['Grade']),
                    'gender': self._safe_convert(row['Gender']),
                    'birthdate': self._safe_convert(row['Birthdate']),
                    'registration_number': self._safe_convert(row['Reg Number']),
                    'competition_number': self._safe_convert(row['Comp Number'])
                },
                'team': {
                    'id': self._safe_convert(row['ANetTeamId']),
                    'code': self._safe_convert(row['TeamCode']),
                    'name': self._safe_convert(row['TeamName']),
                    'city': self._safe_convert(row['Team City']),
                    'state': self._safe_convert(row['Team State'])
                },
                'event': {
                    'division_id': self._safe_convert(row['DivID']),
                    'division_number': self._safe_convert(row['DivNum']),
                    'division': self._safe_convert(row['Division']),
                    'distance': self._safe_convert(row['Distance']),
                    'meters': self._safe_convert(row['Meters'])
                },
                'performance': {
                    'seed_time': self._process_time(row['Seed']),
                    'seed_display': self._safe_convert(row['Seed']),
                    'status': self._safe_convert(row['AcceptanceStatus'])
                },
                'registration': {
                    'date_added': self._safe_convert(row['Date Added']),
                    'date_updated': self._safe_convert(row['Date Registration Updated']),
                    'registered_by': {
                        'name': self._safe_convert(row['Registered by Name']),
                        'email': self._safe_convert(row['Registered by Email'])
                    }
                },
                'system_info': {
                    'created_at': datetime.now().isoformat(),
                    'updated_at': datetime.now().isoformat(),
                    'source_file': self.file_name
                }
            }
        except Exception as e:
            self.logger.error(f"Error formatting entry: {str(e)}", exc_info=True)
            raise

    def _update_stats(self, stats: MeetStats, entry: Dict) -> None:
        """Update meet statistics from entry data."""
        team_code = entry['team']['code']
        
        # Update team stats
        team_stats = stats.team_stats[team_code]
        team_stats['entry_count'] += 1
        team_stats['divisions'].add(entry['event']['division'])
        team_stats['events'].add(entry['event']['distance'])
        
        # Update global stats
        stats.total_entries += 1
        stats.divisions.add(entry['event']['division'])
        stats.events.add(entry['event']['distance'])

    def _process_entries(self, df: pd.DataFrame) -> Tuple[List[Dict], MeetStats]:
        """Process all entries and collect statistics."""
        stats = MeetStats()
        entries = []
        seen_athletes = set()
        seen_teams = set()
        
        try:
            for _, row in df.iterrows():
                entry = self._format_entry_data(row)
                entries.append(entry)
                
                # Track unique athletes
                athlete_id = entry['athlete']['id']
                if athlete_id not in seen_athletes:
                    seen_athletes.add(athlete_id)
                    stats.total_athletes += 1
                
                # Track unique teams
                team_code = entry['team']['code']
                if team_code not in seen_teams:
                    seen_teams.add(team_code)
                    stats.total_teams += 1
                
                self._update_stats(stats, entry)
            
            return entries, stats
            
        except Exception as e:
            self.logger.error(f"Error processing entries: {str(e)}", exc_info=True)
            raise

    def _batch_write_entries(self, entries: List[Dict]) -> None:
        """Write entries in efficient batches."""
        batch = self.db.batch()
        count = 0
        
        try:
            for entry in entries:
                # Create a unique ID for each entry
                entry_id = f"{entry['athlete']['id']}_{entry['event']['division_id']}"
                
                entry_ref = self.db.collection('meet_data_collection')\
                               .document(self.meet_id)\
                               .collection('entries')\
                               .document(entry_id)
                
                batch.set(entry_ref, entry)
                count += 1
                
                if count >= self.BATCH_SIZE:
                    batch.commit()
                    self.logger.info(f"Committed batch of {count} entries")
                    batch = self.db.batch()
                    count = 0
            
            if count > 0:
                batch.commit()
                self.logger.info(f"Committed final batch of {count} entries")
                
        except Exception as e:
            self.logger.error(f"Error writing entries: {str(e)}", exc_info=True)
            raise

    def _write_meet_metadata(self, stats: MeetStats) -> None:
        """Write meet metadata."""
        try:
            metadata = {
                'meet_info': {
                    'name': self.meet_name,
                    'date': self.meet_date,
                    'id': self.meet_id
                },
                'stats': {
                    'total_entries': stats.total_entries,
                    'total_athletes': stats.total_athletes,
                    'total_teams': stats.total_teams,
                    'divisions': list(stats.divisions),
                    'events': list(stats.events),
                    'team_stats': {
                        team_code: {
                            'entry_count': team_stats['entry_count'],
                            'divisions': list(team_stats['divisions']),
                            'events': list(team_stats['events'])
                        }
                        for team_code, team_stats in stats.team_stats.items()
                    }
                },
                'storage': {
                    'picture_folder_name': self.picture_folder_name,
                    'picture_folder_path': self.picture_folder_path,
                    'source_file': self.file_name
                },
                'system_info': {
                    'processed_at': datetime.now().isoformat(),
                    'updated_at': datetime.now().isoformat()
                }
            }
            
            self.db.collection('meet_data_collection')\
                .document(self.meet_id)\
                .set(metadata)
                
            self.logger.info("Successfully wrote meet metadata")
            
        except Exception as e:
            self.logger.error(f"Error writing meet metadata: {str(e)}", exc_info=True)
            raise

    def upload_source_file(self) -> str:
        """Upload the source file to Firebase Storage."""
        try:
            blob = self.bucket.blob(f"{self.picture_folder_name}/{self.file_name}")
            blob.upload_from_filename(self.file_path)
            self.logger.info(f"Uploaded source file to {blob.public_url}")
            return blob.public_url
            
        except Exception as e:
            self.logger.error(f"Error uploading source file: {str(e)}", exc_info=True)
            raise

    def process_meet(self) -> str:
        """Process meet data with optimized data structure."""
        try:
            self.logger.info(f"Processing meet: {self.meet_name}")
            
            # Read CSV file
            df = pd.read_csv(self.file_path)
            self.logger.info(f"Loaded {len(df)} entries from CSV")
            
            # Process entries and collect statistics
            entries, stats = self._process_entries(df)
            self.logger.info(f"Processed {stats.total_entries} entries for {stats.total_athletes} athletes")
            
            # Write data in batches
            self._batch_write_entries(entries)
            
            # Write meet metadata
            self._write_meet_metadata(stats)
            
            # Upload source file
            source_url = self.upload_source_file()
            
            return self.meet_id
            
        except Exception as e:
            self.logger.error(f"Error processing meet: {str(e)}", exc_info=True)
            raise

def main():
    try:
        handler = OptimizedMeetDataHandler()
        meet_id = handler.process_meet()
        print(f"\nProcessing completed successfully!")
        print(f"Meet ID: {meet_id}")
        print(f"Picture folder: {handler.picture_folder_name}")
    except Exception as e:
        logging.error(f"Failed to process meet: {str(e)}", exc_info=True)
        print("\nFailed to process meet. Check logs for details.")

if __name__ == "__main__":
    main()
