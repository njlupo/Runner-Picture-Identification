import React, { useState } from 'react';
import Header from './Header'; // Importing the Header component
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Loader2, ImageOff } from 'lucide-react';

const AthleteCard = ({ athlete }) => {
  const [failedImages, setFailedImages] = useState(new Set());
  
  const formatMeetName = (meet_id) => {
    if (!meet_id) return "Unknown Meet";
    return meet_id
      .replace(/_/g, ' ')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
      .replace(/\d{8}$/, '');
  };

  return (
    <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl shadow-2xl overflow-hidden border border-gray-800">
      <div className="bg-gray-900/80 px-8 py-8 border-b border-gray-800">
        <h2 className="text-4xl font-bold text-center text-white tracking-tight">
          {athlete.personal_info.first_name} {athlete.personal_info.last_name}
        </h2>
        <p className="text-xl text-center text-accent mt-3 font-medium">
          {athlete.team_info.team_name}
        </p>
      </div>

      <div className="p-8">
        {athlete.competition_history?.entries?.map((entry, entryIndex) => {
          if (!entry.photos?.length) return null;
          
          return (
            <div key={entryIndex} className="mb-16 last:mb-0">
              <div className="border-b border-gray-800 mb-8">
                <h3 className="text-2xl font-semibold text-white pb-4 tracking-wide">
                  {formatMeetName(entry.meet_id)}
                </h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {entry.photos.map((photo, photoIndex) => {
                  const photoId = `${entryIndex}-${photoIndex}`;
                  const hasError = failedImages.has(photoId);
                  
                  return (
                    <div 
                      key={photoId} 
                      className="group relative rounded-lg overflow-hidden shadow-xl bg-gray-800 aspect-[4/3]
                               transition-all duration-300 hover:shadow-accent/20 hover:shadow-2xl"
                    >
                      {photo.url && !hasError ? (
                        <>
                          <img 
                            src={photo.url}
                            alt={`${athlete.personal_info.first_name} at ${formatMeetName(entry.meet_id)}`}
                            className="w-full h-full object-cover transition-all duration-500 
                                     group-hover:scale-105"
                            onError={() => {
                              setFailedImages(prev => new Set([...prev, photoId]));
                            }}
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent 
                                        opacity-0 group-hover:opacity-100 transition-opacity duration-300"/>
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageOff className="w-12 h-12 text-gray-600" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const AthleteSearch = () => {
  const [searchParams, setSearchParams] = useState({
    firstName: '',
    lastName: '',
    teamName: ''
  });
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setSearchParams(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:3001/api/athletes/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          first_name: searchParams.firstName,
          last_name: searchParams.lastName,
          team_name: searchParams.teamName
        })
      });

      if (!response.ok) {
        throw new Error('Search failed');
      }

      const data = await response.json();
      setResults(data);
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to search athletes. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-200 font-sans antialiased">
      {/* Header Component */}
      <Header />

      <div className="max-w-7xl mx-auto px-4 py-12">
        <Card className="mb-12 bg-gray-900/50 backdrop-blur-sm border-gray-800">
          <CardHeader className="pb-4">
            <CardTitle className="text-center text-3xl font-bold tracking-tight text-white">
              Athlete Photo Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">First Name</label>
                  <Input
                    name="firstName"
                    value={searchParams.firstName}
                    onChange={handleInputChange}
                    placeholder="Enter first name"
                    className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500
                             focus:border-accent focus:ring-accent/20"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Last Name</label>
                  <Input
                    name="lastName"
                    value={searchParams.lastName}
                    onChange={handleInputChange}
                    placeholder="Enter last name"
                    className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500
                             focus:border-accent focus:ring-accent/20"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Team Name</label>
                  <Input
                    name="teamName"
                    value={searchParams.teamName}
                    onChange={handleInputChange}
                    placeholder="Enter team name"
                    className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500
                             focus:border-accent focus:ring-accent/20"
                  />
                </div>
              </div>
              <Button 
                type="submit" 
                disabled={loading || (!searchParams.firstName && !searchParams.lastName && !searchParams.teamName)}
                className="w-full bg-accent hover:bg-accent/90 text-gray-900 font-semibold
                         transition-all duration-300 disabled:opacity-50 py-6"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Searching...
                  </>
                ) : 'Search Athletes'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {error && (
          <div className="mb-8 p-4 bg-red-900/50 border border-red-800 text-red-200 rounded-lg">
            {error}
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-16">
            {results.map((athlete, index) => (
              <AthleteCard key={index} athlete={athlete} />
            ))}
          </div>
        )}

        {results.length === 0 && !loading && !error && (
          <div className="text-center text-gray-400 mt-12">
            No athletes found matching your search criteria.
          </div>
        )}
      </div>
    </div>
  );
};

export default AthleteSearch;
