# from typing import Dict, List, Optional, Any, Tuple
# from dataclasses import dataclass
# from datetime import datetime
# import pandas as pd
# import numpy as np
# from firebase_admin import credentials, firestore, storage
# import firebase_admin
# import logging
# from pathlib import Path
# from collections import defaultdict
# import os
# from dotenv import load_dotenv

# @dataclass
# class MeetStats:
#     total_entries: int = 0
#     total_athletes: int = 0
#     total_teams: int = 0
#     divisions: set = None
#     events: set = None
#     team_stats: Dict = None
    
#     def __post_init__(self):
#         self.divisions = set() if self.divisions is None else self.divisions
#         self.events = set() if self.events is None else self.events
#         self.team_stats = defaultdict(lambda: {
#             'athlete_count': 0,
#             'entry_count': 0,
#             'divisions': set(),
#             'events': set()
#         }) if self.team_stats is None else self.team_stats

# class MeetDataHandler:
#     def __init__(self, meet_name: str = None, meet_date: str = None, file_path: str = None):
#         self.logger = self._setup_logging()
#         self.BATCH_SIZE = 500
#         self._load_config()
#         self._initialize_firebase()
        
#         self.meet_name = meet_name
#         self.meet_date = meet_date
#         self.file_path = file_path
        
#         if all([meet_name, meet_date, file_path]):
#             self.file_name = Path(file_path).name
#             self.meet_id = self._generate_meet_id()
#             self.storage_folder = self.meet_id
#             self.storage_path = f"{self.storage_bucket}/{self.meet_id}"

#     def _setup_logging(self) -> logging.Logger:
#         logger = logging.getLogger(__name__)
#         logging.basicConfig(
#             level=logging.INFO,
#             format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
#             handlers=[
#                 logging.FileHandler('meet_processing.log'),
#                 logging.StreamHandler()
#             ]
#         )
#         return logger

#     def _load_config(self):
#         load_dotenv()
#         self.project_id = os.getenv('FIREBASE_PROJECT_ID')
#         self.storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET')
#         if not all([self.project_id, self.storage_bucket]):
#             raise ValueError("Missing required environment variables")

#     def _initialize_firebase(self):
#         try:
#             firebase_admin.get_app()
#         except ValueError:
#             cred_path = Path("bib-identification-firebase-adminsdk-uphui-70219c093a.json")
#             if not cred_path.exists():
#                 raise FileNotFoundError(f"Firebase credentials not found at {cred_path}")
            
#             cred = credentials.Certificate(str(cred_path))
#             firebase_admin.initialize_app(cred, {
#                 'projectId': self.project_id,
#                 'storageBucket': self.storage_bucket
#             })
#         self.db = firestore.client()
#         self.bucket = storage.bucket()

#     def _generate_meet_id(self) -> str:
#         return f"{self.meet_name.lower().replace(' ', '_')}_{self.meet_date}"

#     @staticmethod
#     def _safe_convert(value: Any) -> Any:
#         # Return None for null/nan values
#         if pd.isna(value):
#             return None
            
#         # Handle different types of values
#         if isinstance(value, (np.integer, pd.Int64Dtype, int)):
#             return str(int(value))
#         if isinstance(value, (np.floating, float)):
#             if np.isnan(value):
#                 return None
#             # Convert float to integer if it's a whole number
#             if value.is_integer():
#                 return str(int(value))
#             return str(value)
#         if isinstance(value, np.bool_):
#             return str(value)
        
#         # Handle arrays and series
#         if isinstance(value, (np.ndarray, pd.Series)):
#             return [MeetDataHandler._safe_convert(x) for x in value if pd.notna(x)]
        
#         # Convert everything else to string if not None
#         return str(value) if value is not None else None

#     def _process_time(self, time_str: str) -> Optional[str]:
#         """Convert time values to string representation"""
#         try:
#             if pd.isna(time_str):
#                 return None
#             if ':' in str(time_str):
#                 minutes, seconds = time_str.split(':')
#                 # Convert to seconds then back to string
#                 total_seconds = float(minutes) * 60 + float(seconds)
#                 return str(total_seconds)
#             return str(float(time_str)) if time_str is not None else None
#         except (ValueError, AttributeError):
#             return None

#     def _format_entry_data(self, row: pd.Series) -> Dict[str, Any]:
#         return {
#             'meet_info': {
#                 'meet_id': self._safe_convert(self.meet_id),
#                 'meet_date': self._safe_convert(self.meet_date),
#                 'name': self._safe_convert(self.meet_name),
#                 'storage_folder': self._safe_convert(self.storage_folder)
#             },
#             'athlete': {
#                 'id': self._safe_convert(row.get('ANetAthleteId')),
#                 'first_name': self._safe_convert(row.get('FirstName')),
#                 'last_name': self._safe_convert(row.get('LastName')),
#                 'grade': self._safe_convert(row.get('Grade')),
#                 'gender': self._safe_convert(row.get('Gender')),
#                 'birthdate': self._safe_convert(row.get('Birthdate')),
#                 'registration_number': self._safe_convert(row.get('Reg Number')),
#                 'competition_number': self._safe_convert(row.get('Comp Number'))
#             },
#             'team': {
#                 'id': self._safe_convert(row.get('ANetTeamId')),
#                 'code': self._safe_convert(row.get('TeamCode')),
#                 'name': self._safe_convert(row.get('TeamName')),
#                 'city': self._safe_convert(row.get('Team City')),
#                 'state': self._safe_convert(row.get('Team State'))
#             },
#             'event': {
#                 'division_id': self._safe_convert(row.get('DivID')),
#                 'division_number': self._safe_convert(row.get('DivNum')),
#                 'division': self._safe_convert(row.get('Division')),
#                 'distance': self._safe_convert(row.get('Distance')),
#                 'meters': self._safe_convert(row.get('Meters'))
#             },
#             'performance': {
#                 'seed_time': self._process_time(row.get('Seed')),
#                 'seed_display': self._safe_convert(row.get('Seed')),
#                 'status': self._safe_convert(row.get('AcceptanceStatus'))
#             },
#             'system_info': {
#                 'created_at': datetime.now().isoformat(),
#                 'updated_at': datetime.now().isoformat(),
#                 'source_file': self._safe_convert(self.file_name),
#                 'storage_path': self._safe_convert(f"{self.storage_folder}/{self.file_name}")
#             }
#         }

#     def _update_stats(self, stats: MeetStats, entry: Dict) -> None:
#         team_code = entry['team']['code']
#         team_stats = stats.team_stats[team_code]
#         team_stats['entry_count'] += 1
#         team_stats['divisions'].add(entry['event']['division'])
#         team_stats['events'].add(entry['event']['distance'])
        
#         stats.total_entries += 1
#         stats.divisions.add(entry['event']['division'])
#         stats.events.add(entry['event']['distance'])

#     def _process_entries(self, df: pd.DataFrame) -> Tuple[List[Dict], MeetStats]:
#         stats = MeetStats()
#         entries = []
#         seen_athletes = set()
#         seen_teams = set()
        
#         for _, row in df.iterrows():
#             entry = self._format_entry_data(row)
#             entries.append(entry)
            
#             athlete_id = entry['athlete']['id']
#             if athlete_id not in seen_athletes:
#                 seen_athletes.add(athlete_id)
#                 stats.total_athletes += 1
            
#             team_code = entry['team']['code']
#             if team_code not in seen_teams:
#                 seen_teams.add(team_code)
#                 stats.total_teams += 1
            
#             self._update_stats(stats, entry)
        
#         return entries, stats

#     def _batch_write_entries(self, entries: List[Dict]) -> None:
#         batch = self.db.batch()
#         count = 0
        
#         for entry in entries:
#             entry_id = f"{entry['athlete']['id']}_{entry['event']['division_id']}"
#             entry_ref = self.db.collection('meet_data_collection')\
#                            .document(self.meet_id)\
#                            .collection('entries')\
#                            .document(entry_id)
            
#             batch.set(entry_ref, entry)
#             count += 1
            
#             if count >= self.BATCH_SIZE:
#                 batch.commit()
#                 self.logger.info(f"Committed batch of {count} entries")
#                 batch = self.db.batch()
#                 count = 0
        
#         if count > 0:
#             batch.commit()
#             self.logger.info(f"Committed final batch of {count} entries")

#     def _write_meet_metadata(self, stats: MeetStats) -> None:
#         metadata = {
#             'meet_info': {
#                 'name': self._safe_convert(self.meet_name),
#                 'date': self._safe_convert(self.meet_date),
#                 'id': self._safe_convert(self.meet_id),
#                 'storage_folder': self._safe_convert(self.storage_folder)
#             },
#             'stats': {
#                 'total_entries': self._safe_convert(stats.total_entries),
#                 'total_athletes': self._safe_convert(stats.total_athletes),
#                 'total_teams': self._safe_convert(stats.total_teams),
#                 'divisions': [self._safe_convert(div) for div in stats.divisions],
#                 'events': [self._safe_convert(event) for event in stats.events],
#                 'team_stats': {
#                     self._safe_convert(team_code): {
#                         'entry_count': self._safe_convert(team_stats['entry_count']),
#                         'divisions': [self._safe_convert(div) for div in team_stats['divisions']],
#                         'events': [self._safe_convert(event) for event in team_stats['events']]
#                     }
#                     for team_code, team_stats in stats.team_stats.items()
#                 }
#             },
#             'storage': {
#                 'folder_name': self._safe_convert(self.storage_folder),
#                 'folder_path': self._safe_convert(self.storage_path),
#                 'source_file': self._safe_convert(self.file_name)
#             },
#             'system_info': {
#                 'processed_at': datetime.now().isoformat(),
#                 'updated_at': datetime.now().isoformat()
#             }
#         }
        
#         self.db.collection('meet_data_collection')\
#             .document(self.meet_id)\
#             .set(metadata)

#     def upload_source_file(self) -> str:
#         blob = self.bucket.blob(f"{self.storage_folder}/{self.file_name}")
#         blob.upload_from_filename(self.file_path)
#         return blob.public_url

#     def process_meet(self) -> Dict[str, str]:
#         self.logger.info(f"Processing meet: {self.meet_name}")
        
#         df = pd.read_csv(self.file_path)
#         self.logger.info(f"Loaded {len(df)} entries from CSV")
        
#         entries, stats = self._process_entries(df)
#         self.logger.info(f"Processed {stats.total_entries} entries for {stats.total_athletes} athletes")
        
#         self._batch_write_entries(entries)
#         self._write_meet_metadata(stats)
#         self.upload_source_file()
        
#         return {
#             'meet_id': self._safe_convert(self.meet_id),
#             'total_entries': self._safe_convert(stats.total_entries),
#             'total_athletes': self._safe_convert(stats.total_athletes)
#         }