import React, { useState } from 'react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ArrowLeft, Search, Camera } from 'lucide-react';

const SearchScreen = ({ onBack }) => {
  const [searchData, setSearchData] = useState({
    firstName: '',
    lastName: '',
    team: ''
  });
  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setSearchData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Replace with your actual API endpoint
      const response = await fetch('/api/search-athlete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          first_name: searchData.firstName,
          last_name: searchData.lastName,
          team_name: searchData.team
        })
      });

      if (!response.ok) {
        throw new Error('Search failed');
      }

      const data = await response.json();
      setSearchResults(data);
    } catch (err) {
      setError('Failed to search for athlete. Please try again.');
      console.error('Search error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="container mx-auto max-w-4xl">
        <Button
          variant="ghost"
          className="mb-6"
          onClick={onBack}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-2xl">Search Your Photos</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="space-y-6">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    First Name
                  </label>
                  <Input
                    name="firstName"
                    value={searchData.firstName}
                    onChange={handleInputChange}
                    placeholder="Enter first name"
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Last Name
                  </label>
                  <Input
                    name="lastName"
                    value={searchData.lastName}
                    onChange={handleInputChange}
                    placeholder="Enter last name"
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Team
                  </label>
                  <Input
                    name="team"
                    value={searchData.team}
                    onChange={handleInputChange}
                    placeholder="Enter team name"
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full"
                disabled={loading || (!searchData.firstName && !searchData.lastName && !searchData.team)}
              >
                <Search className="mr-2 h-4 w-4" />
                {loading ? 'Searching...' : 'Search Photos'}
              </Button>
            </form>

            {error && (
              <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-lg">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results Section */}
        {searchResults && searchResults.length > 0 && (
          <div className="space-y-6">
            {searchResults.map((athlete, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <div className="mb-4">
                    <h3 className="text-xl font-semibold">
                      {athlete.personal_info.first_name} {athlete.personal_info.last_name}
                    </h3>
                    <p className="text-gray-600">
                      {athlete.team_info.team_name} - {athlete.team_info.team_city}, {athlete.team_info.team_state}
                    </p>
                  </div>

                  {athlete.meets.map((meet, meetIndex) => (
                    <div key={meetIndex} className="mt-4 border-t pt-4">
                      <h4 className="font-medium">{meet.meet_name}</h4>
                      <p className="text-sm text-gray-600 mb-2">Bib #{meet.bib_number}</p>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {meet.photos.map((photo, photoIndex) => (
                          <div key={photoIndex} className="relative group">
                            <img
                              src={photo.url}
                              alt={`Race photo ${photoIndex + 1}`}
                              className="w-full h-48 object-cover rounded-lg"
                            />
                            <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs p-2 rounded-b-lg">
                              <div className="flex items-center">
                                <Camera className="h-3 w-3 mr-1" />
                                <span>Confidence: {(photo.confidence * 100).toFixed(1)}%</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {searchResults && searchResults.length === 0 && (
          <Card>
            <CardContent className="p-6 text-center text-gray-600">
              No athletes found matching your search criteria.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default SearchScreen;