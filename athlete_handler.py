import pandas as pd
from pathlib import Path
from datetime import datetime
import json
import os

class AthleteHandler:
    def __init__(self, csv_path='MeetEntries.csv', tracking_file='athlete_tracking.json'):
        """Initialize with meet entries data and tracking system."""
        self.athlete_data = self.load_athlete_data(csv_path)
        self.tracking_file = tracking_file
        self.athlete_tracking = self.load_tracking_data()
        self.results_dir = Path('./results2')
        self.results_dir.mkdir(exist_ok=True)

    def load_athlete_data(self, csv_path):
        """Load athlete data from MeetEntries CSV file."""
        try:
            df = pd.read_csv(csv_path)
            df['Comp Number'] = df['Comp Number'].astype(str)
            return df
        except Exception as e:
            print(f"Error loading athlete data: {str(e)}")
            return pd.DataFrame()

    def load_tracking_data(self):
        """Load or initialize athlete tracking data."""
        if os.path.exists(self.tracking_file):
            try:
                with open(self.tracking_file, 'r') as f:
                    return json.load(f)
            except Exception as e:
                print(f"Error loading tracking data: {str(e)}")
                return self.initialize_tracking_data()
        else:
            return self.initialize_tracking_data()

    def initialize_tracking_data(self):
        """Initialize empty tracking data structure."""
        return {
            "athletes": {},  # Keyed by bib number
            "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }

    def save_tracking_data(self):
        """Save tracking data to file."""
        try:
            with open(self.tracking_file, 'w') as f:
                json.dump(self.athlete_tracking, f, indent=4)
        except Exception as e:
            print(f"Error saving tracking data: {str(e)}")

    def create_athlete_metadata(self, athlete_row):
        """Create metadata for an athlete from meet entries."""
        return {
            "name": f"{athlete_row['FirstName']} {athlete_row['LastName']}",
            "team": athlete_row['TeamName'],
            "team_code": athlete_row['TeamCode'],
            "events": self.get_athlete_events(athlete_row['Comp Number']),
            "division": athlete_row['Division'],
            "grade": str(athlete_row['Grade']),
            "gender": athlete_row['Gender'],
            "seed_times": {
                event: self.get_seed_time(athlete_row['Comp Number'], event)
                for event in self.get_athlete_events(athlete_row['Comp Number'])
            }
        }

    def update_athlete_tracking(self, bib_number, image_name, timestamp, confidence):
        """Update tracking information for an athlete."""
        if bib_number not in self.athlete_tracking["athletes"]:
            # Get athlete data and create metadata
            athlete_data = self.athlete_data[self.athlete_data['Comp Number'] == bib_number]
            if not athlete_data.empty:
                meta_data = self.create_athlete_metadata(athlete_data.iloc[0])
                self.athlete_tracking["athletes"][bib_number] = {
                    "meta_data": meta_data,
                    "appearances": [],
                    "first_seen": timestamp,
                    "last_seen": timestamp
                }
            else:
                print(f"Warning: No meet entry data found for bib number {bib_number}")
                return
        
        # Add new appearance
        appearance = {
            "image": image_name,
            "timestamp": timestamp,
            "confidence": confidence
        }
        
        # Check if this appearance is already recorded
        if not any(a["image"] == image_name for a in self.athlete_tracking["athletes"][bib_number]["appearances"]):
            self.athlete_tracking["athletes"][bib_number]["appearances"].append(appearance)
            self.athlete_tracking["athletes"][bib_number]["last_seen"] = timestamp
            
        self.athlete_tracking["last_updated"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        self.save_tracking_data()

    def get_seed_time(self, bib_number, event):
        """Get seed time for specific athlete and event."""
        athlete_event = self.athlete_data[
            (self.athlete_data['Comp Number'] == bib_number) & 
            (self.athlete_data['Distance'] == event)
        ]
        if not athlete_event.empty:
            return athlete_event.iloc[0]['Seed']
        return None

    def get_athlete_events(self, bib_number):
        """Get all events for a specific athlete."""
        athlete_entries = self.athlete_data[self.athlete_data['Comp Number'] == bib_number]
        return athlete_entries['Distance'].unique().tolist()

    def get_athlete_info(self, bib_number):
        """Get athlete information including tracking history and metadata."""
        if bib_number in self.athlete_tracking["athletes"]:
            athlete_data = self.athlete_tracking["athletes"][bib_number]
            return {
                **athlete_data["meta_data"],
                'tracking': {
                    'appearances': athlete_data['appearances'],
                    'first_seen': athlete_data['first_seen'],
                    'last_seen': athlete_data['last_seen'],
                    'total_appearances': len(athlete_data['appearances'])
                }
            }
        return None

    def create_metadata(self, image_name, bib_numbers_with_confidence):
        """Create metadata including comprehensive athlete information and update tracking."""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        base_name = Path(image_name).stem
        
        athletes = []
        for bib, confidence in bib_numbers_with_confidence:
            # Update tracking for this detection
            self.update_athlete_tracking(bib, image_name, timestamp, confidence)
            
            athlete_info = self.get_athlete_info(bib)
            if athlete_info:
                athletes.append({
                    'bib_number': bib,
                    'confidence': confidence,
                    'athlete_info': athlete_info
                })
            else:
                athletes.append({
                    'bib_number': bib,
                    'confidence': confidence,
                    'athlete_info': 'Athlete not found in meet entries'
                })

        metadata = {
            "pictureID": base_name,
            "timestamp": timestamp,
            "original-picture-location": image_name,
            "detected_athletes": athletes,
            "total_athletes_detected": len(athletes)
        }
        return metadata

    def get_athlete_timeline(self, bib_number):
        """Get chronological timeline of an athlete's appearances."""
        if bib_number in self.athlete_tracking["athletes"]:
            athlete_data = self.athlete_tracking["athletes"][bib_number]
            appearances = sorted(athlete_data["appearances"], key=lambda x: x["timestamp"])
            return {
                "bib_number": bib_number,
                "meta_data": athlete_data["meta_data"],
                "total_appearances": len(appearances),
                "first_seen": appearances[0]["timestamp"],
                "last_seen": appearances[-1]["timestamp"],
                "timeline": appearances
            }
        return None

    def get_current_athletes(self, time_window_minutes=30):
        """Get athletes detected within the last specified time window."""
        current_time = datetime.now()
        recent_athletes = []
        
        for bib, data in self.athlete_tracking["athletes"].items():
            if data["appearances"]:
                last_seen = datetime.strptime(data["last_seen"], "%Y-%m-%d %H:%M:%S")
                time_diff = (current_time - last_seen).total_seconds() / 60
                
                if time_diff <= time_window_minutes:
                    recent_athletes.append({
                        "bib_number": bib,
                        "meta_data": data["meta_data"],
                        "last_seen": data["last_seen"]
                    })
        
        return recent_athletes

    def print_athlete_detection(self, bib_number, confidence):
        """Print detection information including comprehensive details."""
        athlete_info = self.get_athlete_info(bib_number)
        if athlete_info:
            print(f"Found number {bib_number} with confidence {confidence:.2f}")
            # print(f"Athlete: {athlete_info['name']}")
            # print(f"Team: {athlete_info['team']} ({athlete_info['team_code']})")
            # print(f"Events: {', '.join(athlete_info['events'])}")
            # print(f"Division: {athlete_info['division']}")
            # print(f"Total Appearances: {athlete_info['tracking']['total_appearances']}")
            # print("-" * 40)
        # else:
            # print(f"Found number {bib_number} with confidence {confidence:.2f} - Athlete not found in meet entries")