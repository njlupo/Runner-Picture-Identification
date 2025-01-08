from flask import Flask, request, jsonify
from flask_cors import CORS
from athlete_photo_lookup import AthletePhotoLookup
import os

app = Flask(__name__, static_folder='build', static_url_path='/')
CORS(app)  # Enable CORS for frontend requests

# Initialized the AthletePhotoLookup class
lookup = AthletePhotoLookup()

@app.route('/api/search-athlete', methods=['POST'])
def search_athlete(): 
    try:
        data = request.json
        # Log the incoming request
        print(f"Received search request: {data}")
        
        results = lookup.search_athlete(
            first_name=data.get('first_name'),
            last_name=data.get('last_name'),
            team_name=data.get('team_name')
        )
        
        # Log the results count
        print(f"Found {len(results)} results")
        return jsonify(results)
        
    except Exception as e:
        print(f"Error processing request: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy'})

# Serve React App
@app.route('/')
def serve():
    return app.send_static_file('index.html')

if __name__ == '__main__':
    app.run(debug=True, port=5000)