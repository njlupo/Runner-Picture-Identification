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
import PhotoSearchTabs from './ui/photo-search-tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import YourPhotos from './YourPhotos';
import SubscriptionInfo from './ui/subscription-info';
import PhotoGrid from './PhotoGrid';
import TeamBanner from './profileComponents/teamBanner';
import AthleteBanner from './profileComponents/athleteBanner';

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


// Update the MeetSection component in AthleteSearch.jsx

const MeetSection = ({ meetData, type, onAthleteSelect, teamName = '' }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="bg-[#0e1117] rounded-lg border border-gray-800/50 overflow-hidden mb-4 mx-2">
      <button 
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-3 flex items-center justify-between text-left"
      >
        <div>
          <h3 className="text-base font-medium text-gray-200">
            {formatMeetDate(meetData.meet_id)}
          </h3>
          <span className="text-sm text-gray-400">
            {meetData.photos?.length || 0} photos
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-gray-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400" />
        )}
      </button>
      {isExpanded && (
        <div className="p-2">
          <PhotoGrid
            photos={meetData.photos?.map(photo => ({
              ...photo,
              athletes: type === 'athlete' ? [{ 
                first_name: meetData.athleteName?.split(' ')[0],
                last_name: meetData.athleteName?.split(' ')[1]
              }] : photo.athletes
            })) || []}
            meetName={formatMeetDate(meetData.meet_id)}
            athleteName={type === 'athlete' ? meetData.athleteName : null}
            onAthleteSelect={onAthleteSelect}
            teamName={teamName}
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

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch({
      first_name: searchParams.firstName,
      last_name: searchParams.lastName,
      team_name: searchParams.teamName
    });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full px-4 max-w-lg mx-auto">
      <div className="bg-gray-900/60 backdrop-blur-sm rounded-lg p-4 shadow-xl border border-gray-800/30">
        <h2 className="text-xl font-bold text-white mb-4 text-center">
          {type === 'athlete' ? 'Find Athlete Photos' : 'Find Team Photos'}
        </h2>
        <div className="space-y-3">
          {type === 'athlete' && (
            <>
              <Input
                name="firstName"
                value={searchParams.firstName}
                onChange={(e) => setSearchParams(prev => ({ ...prev, firstName: e.target.value }))}
                placeholder="First Name"
                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 h-12"
              />
              <Input
                name="lastName"
                value={searchParams.lastName}
                onChange={(e) => setSearchParams(prev => ({ ...prev, lastName: e.target.value }))}
                placeholder="Last Name"
                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 h-12"
              />
            </>
          )}
          <Input
            name="teamName"
            value={searchParams.teamName}
            onChange={(e) => setSearchParams(prev => ({ ...prev, teamName: e.target.value }))}
            placeholder="Team Name"
            className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 h-12"
          />
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="w-full mt-4 bg-indigo-600 hover:bg-indigo-700 text-white py-3 text-base font-medium"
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
  
      const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/athletes/search', {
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
      const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/athletes/search', {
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
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <PhotoSearchTabs 
          activeTab={activeTab} 
          onTabChange={setActiveTab}
          hasUser={!!user}
        />
  
        <div className="relative">
          <div className={`relative ${((activeTab === 'your-photos' && user) || results.length > 0) ? 'h-[250px]' : 'h-[400px]'} transition-all duration-300`}>
            <div 
              className="absolute inset-0 bg-cover bg-center transition-all duration-500"
              style={{ backgroundImage: `url('/images/track.jpg')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#020619]/95 via-[#020619]/70 to-transparent" />
            
            <div className="relative z-10 h-full px-4">
              {activeTab === 'your-photos' ? (
                <YourPhotos showOnlyBanner={true} />
              ) : (
                <>
                  {results.length > 0 ? (
                    <div className="flex items-center h-full relative">
                      <Button 
                        onClick={() => {
                          setResults([]);
                          setError('');
                        }}
                        className="absolute top-2 right-2 p-1.5 bg-gray-800/50 hover:bg-gray-800/70 rounded-full"
                      >
                        <X className="h-5 w-5 text-gray-300" />
                      </Button>
                      
                      {activeTab === 'athlete' ? (
                        <AthleteBanner
                          athlete={results[0]}
                          getProfilePhoto={getProfilePhoto}
                          onSubscribe={() => {
                            setSelectedAthleteId(results[0]?.doc_id);
                            setSelectedAthleteName(`${results[0]?.personal_info.first_name} ${results[0]?.personal_info.last_name}`);
                            setShowSubscription(true);
                          }}
                        />
                      ) : (
                        <TeamBanner 
                          results={results}
                          currentTeamName={currentTeamName}
                          getTeamProfilePhoto={getTeamProfilePhoto}
                          onAthleteSelect={handleAthleteSelect}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full">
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
          <div className="max-w-7xl mx-auto">
            <TabsContent value="athlete" className="mt-4">
              {error && (
                <div className="mx-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-200 text-sm">
                  {error}
                </div>
              )}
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
            
            <TabsContent value="team" className="mt-4">
              {results?.length > 0 ? (
                results.map((meet) => (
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
            
            <TabsContent value="your-photos" className="mt-4">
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