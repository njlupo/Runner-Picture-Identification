import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

export const processMeetData = async (formData) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/process-meet`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to process meet data');
  }
};

export const deleteMeet = async (meetId) => {
  try {
    const response = await axios.delete(`${API_BASE_URL}/meet/${meetId}`);
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.error || 'Failed to delete meet');
  }
};