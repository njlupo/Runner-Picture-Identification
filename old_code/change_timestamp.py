import json
import os
from datetime import datetime

def update_date_in_folder(folder_path):
    # Verify the folder exists
    if not os.path.isdir(folder_path):
        print("The specified folder does not exist.")
        return
    
    # List all JSON files in the folder
    json_files = [f for f in os.listdir(folder_path) if f.endswith('.json')]
    
    if not json_files:
        print("No JSON files found in the specified folder.")
        return
    
    # Prompt user for new date in 'YYYY-MM-DD' format
    new_date = input("Enter new date for all photos (YYYY-MM-DD): ")
    
    try:
        # Parse the new date to confirm correct format
        new_date_parsed = datetime.strptime(new_date, '%Y-%m-%d')
        
        # Process each JSON file
        for json_file in json_files:
            json_path = os.path.join(folder_path, json_file)
            
            # Load metadata from JSON file
            with open(json_path, 'r') as file:
                metadata = json.load(file)
            
            # Extract and update only the date part, keeping the original time
            old_timestamp = metadata['timestamp']
            old_time = old_timestamp.split(" ")[1]  # Keep the existing time
            metadata['timestamp'] = f"{new_date} {old_time}"
            
            # Save updated metadata back to JSON file
            with open(json_path, 'w') as file:
                json.dump(metadata, file, indent=4)
            
            print(f"Updated timestamp for {json_file} to {metadata['timestamp']}")
    
    except ValueError:
        print("Invalid date format. Please use 'YYYY-MM-DD'.")

# Folder path containing the JSON files
folder_path = input("Enter the folder path containing photos' metadata JSON files: ")
update_date_in_folder(folder_path)
