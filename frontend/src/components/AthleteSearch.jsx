import React, { useState } from 'react';
import Header from './Header';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Loader2, ImageOff, ChevronDown, ChevronUp } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const formatMeetName = (meet_id) => {
  if (!meet_id) return "Unknown Meet";
  return meet_id
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
    .replace(/\d{8}$/, '');
};

const PhotoGrid = ({ photos, meetName, athleteName }) => {
  const [failedImages, setFailedImages] = useState(new Set());

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
      {photos.map((photo, photoIndex) => {
        const hasError = failedImages.has(photoIndex);
        
        return (
          <div 
            key={photoIndex}
            className="flex flex-col bg-gray-900/30 rounded-lg overflow-hidden"
          >
            <div className="aspect-[3/4] relative">
              {photo.url && !hasError ? (
                <img 
                  src={photo.url}
                  alt={`${athleteName || 'Team photo'} at ${meetName}`}
                  className="w-full h-full object-cover transition-transform duration-300 
                           group-hover:scale-105"
                  onError={() => setFailedImages(prev => new Set([...prev, photoIndex]))}
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-900/50">
                  <ImageOff className="w-6 h-6 text-gray-600" />
                </div>
              )}
            </div>
            {photo.athletes && (
              <div className="p-2 text-sm">
                <div className="text-gray-300 line-clamp-2">
                  {photo.athletes.map(athlete => 
                    `${athlete.first_name} ${athlete.last_name}`
                  ).join(', ')}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const MeetSection = ({ meetData, expanded, onToggle, type }) => {
  return (
    <div className="bg-gray-900/30 rounded-xl border border-gray-800/50 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full p-4 flex items-center justify-between text-left hover:bg-gray-800/30 transition-colors"
      >
        <h3 className="text-lg font-medium text-gray-200">
          {formatMeetName(meetData.meet_id)}
          <span className="ml-2 text-sm text-gray-400">
            ({meetData.photos?.length || 0} photos)
          </span>
        </h3>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-gray-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400" />
        )}
      </button>
      
      {expanded && (
        <div className="p-4 pt-0">
          <PhotoGrid 
            photos={meetData.photos || []}
            meetName={formatMeetName(meetData.meet_id)}
            athleteName={type === 'athlete' ? meetData.athleteName : null}
          />
        </div>
      )}
    </div>
  );
};

const SearchForm = ({ type, onSearch, loading }) => {
  const [searchParams, setSearchParams] = useState({
    firstName: '',
    lastName: '',
    teamName: ''
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setSearchParams(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch({
      first_name: searchParams.firstName,
      last_name: searchParams.lastName,
      team_name: searchParams.teamName
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className={`grid gap-4 ${type === 'athlete' ? 'md:grid-cols-3' : ''}`}>
        {type === 'athlete' && (
          <>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">First Name</label>
              <Input
                name="firstName"
                value={searchParams.firstName}
                onChange={handleInputChange}
                placeholder="Enter first name"
                className="bg-gray-900/50 border-gray-700/50 text-white placeholder:text-gray-500
                         focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Last Name</label>
              <Input
                name="lastName"
                value={searchParams.lastName}
                onChange={handleInputChange}
                placeholder="Enter last name"
                className="bg-gray-900/50 border-gray-700/50 text-white placeholder:text-gray-500
                         focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
              />
            </div>
          </>
        )}
        <div>
          <label className="block text-sm font-medium mb-2 text-gray-300">Team Name</label>
          <Input
            name="teamName"
            value={searchParams.teamName}
            onChange={handleInputChange}
            placeholder="Enter team name"
            className="bg-gray-900/50 border-gray-700/50 text-white placeholder:text-gray-500
                     focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
          />
        </div>
      </div>
      <Button 
        type="submit" 
        disabled={loading || (type === 'athlete' ? 
          (!searchParams.firstName && !searchParams.lastName && !searchParams.teamName) :
          !searchParams.teamName)}
        className="w-full bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white font-semibold
                 transition-all duration-300 disabled:opacity-50 py-6"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Searching...
          </>
        ) : `Search ${type === 'athlete' ? 'Athletes' : 'Team Photos'}`}
      </Button>
    </form>
  );
};

const ResultCard = ({ result }) => {
  const [expandedMeets, setExpandedMeets] = useState(new Set([0]));

  const toggleMeet = (index) => {
    setExpandedMeets(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const meetEntries = result.competition_history?.entries?.filter(entry => entry.photos?.length > 0) || [];

  if (meetEntries.length === 0) return null;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-white px-1">
        {`${result.personal_info.first_name} ${result.personal_info.last_name}`}
      </h2>
      
      <div className="space-y-3">
        {meetEntries.map((entry, index) => (
          <MeetSection
            key={index}
            meetData={{
              ...entry,
              athleteName: `${result.personal_info.first_name} ${result.personal_info.last_name}`
            }}
            type="athlete"
            expanded={expandedMeets.has(index)}
            onToggle={() => toggleMeet(index)}
          />
        ))}
      </div>
    </div>
  );
};

const PhotoSearch = () => {
  const [activeTab, setActiveTab] = useState('athlete');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedMeets, setExpandedMeets] = useState(new Set([0]));

  const handleSearch = async (params) => {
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
          team_name: params.team_name,
          first_name: activeTab === 'athlete' ? params.first_name : '',
          last_name: activeTab === 'athlete' ? params.last_name : ''
        })
      });
  
      if (!response.ok) throw new Error('Search failed');
      let data = await response.json();
      
      if (activeTab === 'team') {
        const meetPhotos = {};
        data.forEach(athlete => {
          athlete.competition_history?.entries?.forEach(entry => {
            if (!entry.photos?.length) return;
            
            if (!meetPhotos[entry.meet_id]) {
              meetPhotos[entry.meet_id] = {
                meet_id: entry.meet_id,
                photos: []
              };
            }
            
            entry.photos.forEach(photo => {
              const existingPhoto = meetPhotos[entry.meet_id].photos.find(p => p.url === photo.url);
              if (existingPhoto) {
                existingPhoto.athletes = [...(existingPhoto.athletes || []), {
                  first_name: athlete.personal_info.first_name,
                  last_name: athlete.personal_info.last_name
                }];
              } else {
                meetPhotos[entry.meet_id].photos.push({
                  ...photo,
                  athletes: [{
                    first_name: athlete.personal_info.first_name,
                    last_name: athlete.personal_info.last_name
                  }]
                });
              }
            });
          });
        });
        
        data = Object.values(meetPhotos).sort((a, b) => 
          formatMeetName(a.meet_id).localeCompare(formatMeetName(b.meet_id))
        );
      }
      
      setResults(data);
    } catch (err) {
      console.error('Search error:', err);
      setError(`Failed to search ${activeTab === 'athlete' ? 'athletes' : 'team photos'}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  const toggleMeet = (index) => {
    setExpandedMeets(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#000000] to-[#112049] text-gray-200">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 py-12">
        <Card className="mb-8 bg-gray-900/30 backdrop-blur-sm border-gray-800/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-center text-3xl font-bold tracking-tight text-white">
              Photo Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="athlete" className="w-full" onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 mb-8 bg-gray-800/50">
                <TabsTrigger 
                  value="athlete"
                  className="data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
                >
                  Athlete Photos
                </TabsTrigger>
                <TabsTrigger 
                  value="team"
                  className="data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
                >
                  Team Photos
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="athlete">
                <SearchForm type="athlete" onSearch={handleSearch} loading={loading} />
              </TabsContent>
              
              <TabsContent value="team">
                <SearchForm type="team" onSearch={handleSearch} loading={loading} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {error && (
          <div className="mb-8 p-4 bg-red-900/50 border border-red-800 text-red-200 rounded-lg">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {activeTab === 'team' ? (
            results.map((meet, index) => (
              <MeetSection
                key={meet.meet_id}
                meetData={meet}
                type="team"
                expanded={expandedMeets.has(index)}
                onToggle={() => toggleMeet(index)}
              />
            ))
          ) : (
            results.map((result, index) => (
              <ResultCard key={index} result={result} />
            ))
          )}
        </div>

        {results.length === 0 && !loading && !error && (
          <div className="text-center text-gray-400 mt-12">
            No photos found matching your search criteria.
          </div>
        )}
      </main>
    </div>
  );
};

export default PhotoSearch;