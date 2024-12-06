// PhotoSearch.jsx
import React, { useState, useEffect } from 'react';
import Header from './Header';
import SubscriptionDialog from './ui/subscription-dialog';
import { AuthContext } from './auth/AuthComponents';
import { Card } from '@/components/ui/card';
import PhotoModal from './PhotoModal';
import { CardHeader } from '@/components/ui/card';
import { CardTitle } from '@/components/ui/card';
import { CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import YourPhotos from './YourPhotos';
import SubscriptionInfo from './ui/subscription-info';
import PhotoGrid from './PhotoGrid';

import { Loader2, ImageOff, UserCircle, ArrowLeft, ChevronDown, ChevronUp, X, Info } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const formatMeetDate = (dateStr) => {
  if (!dateStr || dateStr.length !== 7) return "";
  
  const year = dateStr.slice(0, 4);
  const month = dateStr.slice(4, 6);
  const day = dateStr.slice(6);
  
  // Get the day suffix (st, nd, rd, th)
  const getDaySuffix = (day) => {
    const num = parseInt(day);
    if (num > 3 && num < 21) return 'th';
    switch (num % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  };

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  
  const monthName = months[parseInt(month) - 1];
  const dayWithSuffix = `${parseInt(day)}${getDaySuffix(day)}`;
  
  return `${monthName} ${dayWithSuffix}, ${year}`;
};
const formatMeetName = (meet_id, meetName = "") => {
  if (!meet_id) return "Unknown Meet";
  
  // Extract the date (last 8 characters)
  const dateStr = meet_id.slice(-8);
  const formattedDate = formatMeetDate(dateStr);
  
  // If a meet name is provided, use it; otherwise, format the meet_id
  const displayName = meetName || meet_id
    .slice(0, -8) // Remove the date portion
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
    .trim();
    
  return `${displayName} - ${formattedDate}`;
};
// Add this helper function at the top of your file
const getTeamProfilePhoto = (results) => {
  if (!results || !results.length) return null;
  
  // Find the photo with the most athletes across all meets
  let maxAthletes = 0;
  let profilePhoto = null;

  results.forEach(meet => {
    meet.photos?.forEach(photo => {
      if (photo.athletes?.length > maxAthletes) {
        maxAthletes = photo.athletes.length;
        profilePhoto = photo.url;
      }
    });
  });

  return profilePhoto;
};

// Subscription Dialog Components
const SubscriptionDetailsDialog = ({ isOpen, onClose }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-gray-900 border-gray-800 text-white max-w-md">
        <DialogHeader>
          <button 
            onClick={onClose}
            className="absolute left-4 top-4 p-1 hover:bg-gray-800 rounded-full"
          >
            <X className="h-4 w-4 text-gray-400" />
          </button>
          <DialogTitle className="text-xl font-bold text-center">
            Subscription Details
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-4">
          <div className="space-y-4">
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <h3 className="font-semibold text-lg mb-2 text-[#B91C1C]">
                Season Pass Features
              </h3>
              <ul className="space-y-3 text-gray-300">
                <li className="flex items-start">
                  <div className="mr-2 mt-1 flex-shrink-0">•</div>
                  <span>$10 for unlimited access to all your photos for the entire season</span>
                </li>
                <li className="flex items-start">
                  <div className="mr-2 mt-1 flex-shrink-0">•</div>
                  <span>Automatic email delivery of your photos after every race</span>
                </li>
                <li className="flex items-start">
                  <div className="mr-2 mt-1 flex-shrink-0">•</div>
                  <span>Your subscription helps cover development fees, server costs, photographer expenses, and equipment maintenance</span>
                </li>
              </ul>
            </div>
            <Button
              onClick={onClose}
              className="w-full bg-gray-800 hover:bg-gray-700 text-gray-300"
            >
              Close Details
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};


const MeetSection = ({ meetData, type, onAthleteSelect, teamName = '' }) => {
  const [meetName, setMeetName] = useState("");

  useEffect(() => {
    const fetchMeetName = async () => {
      try {
        const response = await fetch(`http://localhost:3001/api/meets/${meetData.meet_id}`);
        if (response.ok) {
          const data = await response.json();
          setMeetName(data.name);
        }
      } catch (error) {
        console.error('Error fetching meet name:', error);
      }
    };

    if (meetData.meet_id) {
      fetchMeetName();
    }
  }, [meetData.meet_id]);

  return (
    <div className="bg-[#0e1117] rounded-xl border border-gray-800/50 overflow-hidden">
      <div className="w-full p-2">
        <h3 className="text-lg font-medium text-gray-200">
          {formatMeetName(meetData.meet_id, meetName)}
          <span className="ml-2 text-sm text-gray-400">
            ({meetData.photos?.length || 0} photos)
          </span>
        </h3>
      </div>
      <div className="p-2 pt-0">
        <PhotoGrid
          photos={meetData.photos || []}
          meetName={formatMeetName(meetData.meet_id)}
          athleteName={type === 'athlete' ? meetData.athleteName : null}
          onAthleteSelect={onAthleteSelect}
          teamName={teamName}
        />
      </div>
    </div>
  );
};
const SearchForm = ({ type, onSearch, loading }) => {
  const [searchParams, setSearchParams] = useState({
    firstName: '',
    lastName: '',
    teamName: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch({
      first_name: searchParams.firstName,
      last_name: searchParams.lastName,
      team_name: searchParams.teamName
    });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl">
       <div className="bg-gray-900/60 backdrop-blur-sm rounded-lg p-6 shadow-xl border border-gray-800/30">
        <h2 className="text-2xl font-bold text-white mb-6 text-center">
          {type === 'athlete' ? 'Find Athlete Photos' : 'Find Team Photos'}
        </h2>
        <div className={`grid gap-4 ${type === 'athlete' ? 'md:grid-cols-2' : ''}`}>
          {type === 'athlete' && (
            <>
              <Input
                name="firstName"
                value={searchParams.firstName}
                onChange={(e) => setSearchParams(prev => ({ ...prev, firstName: e.target.value }))}
                placeholder="First Name"
                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
              />
              <Input
                name="lastName"
                value={searchParams.lastName}
                onChange={(e) => setSearchParams(prev => ({ ...prev, lastName: e.target.value }))}
                placeholder="Last Name"
                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
              />
            </>
          )}
          <div className={type === 'athlete' ? 'md:col-span-2' : ''}>
            <Input
              name="teamName"
              value={searchParams.teamName}
              onChange={(e) => setSearchParams(prev => ({ ...prev, teamName: e.target.value }))}
              placeholder="Team Name"
              className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
            />
          </div>
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="w-full mt-6 bg-indigo-600 hover:bg-indigo-700 text-white py-6 text-lg font-medium"
        >
          {loading ? (
            <div className="flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
              <span>Searching...</span>
            </div>
          ) : (
            `Search ${type === 'athlete' ? 'Athletes' : 'Team'} Photos`
          )}
        </Button>
      </div>
    </form>
  );
};

const ResultCard = ({ result, onAthleteSelect }) => {
  const [expandedMeets, setExpandedMeets] = useState(new Set([0]));
  const [showSubscription, setShowSubscription] = useState(false);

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

  const athleteName = `${result.personal_info.first_name} ${result.personal_info.last_name}`;
  const meetEntries = result.competition_history?.entries?.filter(entry => entry.photos?.length > 0) || [];
  
  if (meetEntries.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {meetEntries.map((entry, index) => (
          <MeetSection
            key={index}
            meetData={{
              ...entry,
              athleteName
            }}
            type="athlete"
            expanded={expandedMeets.has(index)}
            onToggle={() => toggleMeet(index)}
            onAthleteSelect={onAthleteSelect}
          />
        ))}
      </div>
      <SubscriptionDialog
        isOpen={showSubscription}
        onClose={() => setShowSubscription(false)}
        athleteName={athleteName}
        athleteId={result.doc_id}
      />
    </div>
  );
};
const PhotoSearch = () => {
  const [currentTeamName, setCurrentTeamName] = useState('');
  const [activeTab, setActiveTab] = useState('athlete');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedMeets, setExpandedMeets] = useState(new Set([0]));
  const [showSubscription, setShowSubscription] = useState(false);
  const [selectedAthleteId, setSelectedAthleteId] = useState(null);
  const [selectedAthleteName, setSelectedAthleteName] = useState('');


  const { user } = React.useContext(AuthContext);

  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setResults([]);
    setError('');
  };
  const handleAthleteSelect = async (athlete, teamName = currentTeamName) => {
    setLoading(true);
    setError('');
    
    console.log('handleAthleteSelect called with:', { athlete, teamName });
    
    try {
      const searchParams = {
        first_name: athlete.first_name,
        last_name: athlete.last_name,
        team_name: teamName
      };
      
      console.log('Sending search request with params:', searchParams);
  
      const response = await fetch('http://localhost:3001/api/athletes/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(searchParams)
      });
  
      if (!response.ok) throw new Error('Search failed');
      const data = await response.json();
      
      setActiveTab('athlete');
      setResults(data);
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to load athlete details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Separate function to handle the active tab value change
  const onTabValueChange = (value) => {
    handleTabChange(value);
  };

  const getProfilePhoto = (result) => {
    if (activeTab === 'athlete' && result?.competition_history?.entries) {
      const firstPhotoEntry = result.competition_history.entries.find(entry => entry.photos?.length > 0);
      return firstPhotoEntry?.photos[0]?.url;
    }
    return null;
  };

  const getBannerPhoto = (results) => {
    if (activeTab === 'team' && results?.length > 0) {
      // Find first meet with photos
      const meetWithPhotos = results.find(meet => meet.photos?.length > 0);
      if (meetWithPhotos?.photos?.[0]?.url) {
        return meetWithPhotos.photos[0].url;
      }
    }
    return '/images/track.jpg';
  };

  const handleSearch = async (params) => {
    setLoading(true);
    setError('');
    
    if (activeTab === 'team') {
      setCurrentTeamName(params.team_name);
    }
    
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
  return (
    <div className="min-h-screen bg-[#020619]">
      <Header />
      
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="border-b border-gray-800">
          <div className="max-w-7xl mx-auto">
            <TabsList className="bg-transparent border-b border-gray-800 w-full flex justify-center">
              <TabsTrigger 
                value="athlete" 
                className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white px-8"
              >
                Athlete Photos
              </TabsTrigger>
              <TabsTrigger 
                value="team"
                className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white px-8"
              >
                Team Photos
              </TabsTrigger>
              {user && (
                <TabsTrigger 
                  value="your-photos"
                  className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white px-8"
                >
                  Your Photos
                </TabsTrigger>
              )}
            </TabsList>
          </div>
        </div>
  
        <div className="relative">
          {/* Banner container - dynamically adjust height */}
          <div className={`relative ${((activeTab === 'your-photos' && user) || results.length > 0) ? 'h-[300px]' : 'h-[500px]'} transition-all duration-300`}>
            {/* Background image */}
            <div 
              className="absolute inset-0 bg-cover bg-center transition-all duration-500"
              style={{ backgroundImage: `url('/images/track.jpg')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#020619]/95 via-[#020619]/70 to-transparent" />
            <div className="absolute inset-0 border-b border-black shadow-[0px_0px_6px_1px_rgba(255,255,255,0.3)]" />
            
            {/* Content container */}
            <div className="relative z-10 h-full max-w-7xl mx-auto px-4">
              {activeTab === 'your-photos' ? (
                <YourPhotos showOnlyBanner={true} />
              ) : (
                <>
                  {results.length > 0 ? (
                    <div className="flex items-center h-full">
                      <Button 
                        onClick={() => {
                          setResults([]);
                          setError('');
                        }}
                        className="absolute top-4 right-4 p-2 bg-gray-800/50 hover:bg-gray-800/70 rounded-full"
                      >
                        <X className="h-6 w-6 text-gray-300" />
                      </Button>
                      
                      {activeTab === 'athlete' ? (
                        <div className="flex items-center gap-12 pl-4">
                          <div className="w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#dadadc] to-[#181aba]">
                            <div className="relative w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#a3a0a0] to-[#17216b] shadow-lg">
                              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/40 via-transparent to-transparent"></div>
                              <div className="w-52 h-52 rounded-full overflow-hidden bg-gray-800 flex items-center justify-center shadow-xl ring-4 ring-gray-900/20">
                                {getProfilePhoto(results[0]) ? (
                                  <img 
                                    src={getProfilePhoto(results[0])} 
                                    alt="Profile" 
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <UserCircle className="w-28 h-28 text-gray-600" />
                                )}
                              </div>
                            </div>
                          </div>
  
                          <div className="flex flex-col gap-4">
                            <h2 className="text-4xl font-bold text-white leading-tight">
                              {results[0]?.personal_info.first_name} {results[0]?.personal_info.last_name}
                            </h2>
                            <div className="flex items-center gap-3">
                              <span className="text-2xl text-gray-400">|</span>
                              <p className="text-2xl text-gray-300 font-medium">
                                {results[0]?.team_info?.team_name || results[0]?.team_name || 'Unknown Team'}
                              </p>
                            </div>
                            <div>
                              <button
                                onClick={() => {
                                  setSelectedAthleteId(results[0]?.doc_id);
                                  setSelectedAthleteName(`${results[0]?.personal_info.first_name} ${results[0]?.personal_info.last_name}`);
                                  setShowSubscription(true);
                                }}
                                className="pointer-events-auto relative flex items-center px-12 py-3
                                         text-white rounded-md group
                                         transition-all duration-300
                                         font-bold text-lg tracking-wider border-2 border-[#c3c2c2]
                                         hover:scale-105 hover:shadow-lg hover:shadow-[#881313]/40
                                         active:scale-100 active:shadow-xl active:shadow-[#790f0f]/60
                                         [transform-style:preserve-3d]"
                              >
                                <div className="absolute inset-0 rounded-md bg-[#010000]" />
                                <div className="absolute inset-0 rounded-md bg-[#980000] transition-all duration-300 
                                             group-hover:bg-gradient-to-r group-hover:from-[#ff0505] group-hover:to-[#2b0303]" />
                                <div className="absolute inset-0 overflow-hidden rounded-md">
                                  <div className="absolute inset-0 w-[200%] -skew-x-12 
                                               bg-gradient-to-r from-transparent via-white/20 to-transparent
                                               animate-[smoothShimmer_3s_ease-in-out_infinite]" />
                                </div>
                                <span className="relative z-10">
                                  Subscribe for $10/season
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-12 pl-4">
                          <div className="w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#dadadc] to-[#181aba]">
                            <div className="relative w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#a3a0a0] to-[#17216b] shadow-lg">
                              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/40 via-transparent to-transparent"></div>
                              <div className="w-52 h-52 rounded-full overflow-hidden bg-gray-800 flex items-center justify-center shadow-xl ring-4 ring-gray-900/20">
                                {getTeamProfilePhoto(results) ? (
                                  <img 
                                    src={getTeamProfilePhoto(results)} 
                                    alt="Team Profile" 
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <UserCircle className="w-28 h-28 text-gray-600" />
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col gap-4">
                        
                            <h2 className="text-5xl font-bold text-white leading-tight">
                              {currentTeamName}
                            </h2>
                            <div className="flex items-center gap-3">
                              <p className="text-2xl text-gray-300">
                                {results.reduce((acc, meet) => acc + (meet.photos?.length || 0), 0)} Photos
                              </p>
                              <span className="text-2xl text-gray-400">|</span>
                              <p className="text-2xl text-gray-300">
                                {results.length} Meets
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full pt-12">
                      <SearchForm 
                        type={activeTab} 
                        onSearch={handleSearch} 
                        loading={loading}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
  
        <div className="bg-[#020619] min-h-screen">
          <div className="max-w-7xl mx-auto px-1 py-1">
            <TabsContent value="athlete" className="mt-8">
              {results?.length > 0 ? (
                results.map((result, index) => (
                  <ResultCard 
                    key={index} 
                    result={result} 
                    onAthleteSelect={handleAthleteSelect}
                  />
                ))
              ) : (
                !loading && <SubscriptionInfo />  
              )}
            </TabsContent>
                  
            <TabsContent value="team" className="mt-8">
              {results?.length > 0 ? (
                results.map((meet, index) => (
                  <MeetSection 
                    key={meet.meet_id} 
                    meetData={meet} 
                    type="team" 
                    onAthleteSelect={handleAthleteSelect}
                    teamName={currentTeamName}
                  />
                ))
              ) : (
                !loading && <SubscriptionInfo /> 
              )}
            </TabsContent>
                  
            <TabsContent value="your-photos" className="mt-8">
              <YourPhotos showOnlyContent={true} />
            </TabsContent>
          </div>
        </div>
  
        <SubscriptionDialog
          isOpen={showSubscription}
          onClose={() => setShowSubscription(false)}
          athleteName={selectedAthleteName}
          athleteId={selectedAthleteId}
        />
      </Tabs>
    </div>
  );
};

export default PhotoSearch;