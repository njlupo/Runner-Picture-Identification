from flask import Flask, request, jsonify
from flask_cors import CORS
from athlete_photo_lookup import AthletePhotoLookup
import traceback
import os

# Create the Flask application instance
app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Initialize the AthletePhotoLookup class
lookup = AthletePhotoLookup()

@app.route('/api/search-athlete', methods=['POST'])
def search_athlete():
    try:
        if not request.is_json:
            return jsonify({"error": "Request must be JSON"}), 400

        data = request.json
        print(f"Received search request: {data}")

        results = lookup.search_athlete(
            first_name=data.get('first_name'),
            last_name=data.get('last_name'),
            team_name=data.get('team_name')
        )
        
        print(f"Found {len(results)} results")
        return jsonify(results)
        
    except Exception as e:
        print(f"Error processing request: {str(e)}")
        traceback.print_exc()
        return jsonify({
            'error': str(e),
            'traceback': traceback.format_exc()
        }), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy'})

# This ensures the Flask app is properly exposed
application = app

if __name__ == '__main__':
    app.run(debug=True, port=5000)