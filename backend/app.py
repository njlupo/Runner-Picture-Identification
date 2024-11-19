from flask import Flask, request, jsonify
from flask_cors import CORS
import tempfile
import os
import sys
from pathlib import Path

# Add the backend directory to Python path
backend_dir = Path(__file__).parent
sys.path.append(str(backend_dir))

from utils.meet_handler import MeetDataHandler

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

@app.route('/api/process-meet', methods=['POST'])
def process_meet():
    print("Received request")
    try:
        if 'file' not in request.files:
            print("No file in request")
            return jsonify({'error': 'No file provided'}), 400
            
        file = request.files['file']
        meet_name = request.form.get('meetName')
        meet_date = request.form.get('meetDate')
        
        print(f"Processing meet: {meet_name} on {meet_date}")
        
        if not all([file, meet_name, meet_date]):
            return jsonify({'error': 'Missing required fields'}), 400
            
        temp_dir = tempfile.mkdtemp()
        temp_path = os.path.join(temp_dir, file.filename)
        file.save(temp_path)
        
        handler = MeetDataHandler(meet_name, meet_date, temp_path)
        result = handler.process_meet()
        
        os.unlink(temp_path)
        os.rmdir(temp_dir)
        
        print(f"Successfully processed meet: {result}")
        return jsonify(result)
        
    except Exception as e:
        print(f"Error processing meet: {str(e)}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)