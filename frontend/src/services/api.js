const API_BASE_URL = 'https://athlete-photo-backend-208677157472.us-central1.run.app/api';

export const searchAthletes = async (searchParams) => {
  try {
    const response = await fetch(`${API_BASE_URL}/athletes/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        first_name: searchParams.firstName,
        last_name: searchParams.lastName,
        team_name: searchParams.teamName
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.error || `Request failed: ${response.status}`);
    }

    return response.json();
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
};
