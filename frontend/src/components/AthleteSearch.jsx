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
import PhotoGrid from './PhotoGrid';
import { Loader2, ImageOff, ChevronDown, ChevronUp, X, Info } from 'lucide-react';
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





const MeetSection = ({ meetData, type }) => {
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
    <div className="bg-gray-900/30 rounded-xl border border-gray-800/50 overflow-hidden">
      <div className="w-full p-4">
        <h3 className="text-lg font-medium text-gray-200">
          {formatMeetName(meetData.meet_id, meetName)}
          <span className="ml-2 text-sm text-gray-400">
            ({meetData.photos?.length || 0} photos)
          </span>
        </h3>
      </div>
      <div className="p-4 pt-0">
        <PhotoGrid
          photos={meetData.photos || []}
          meetName={formatMeetName(meetData.meet_id)}
          athleteName={type === 'athlete' ? meetData.athleteName : null}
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
                className="bg-gray-900/50 border-gray-700/50 text-white placeholder:text-gray-500 focus:border-indigo-500 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Last Name</label>
              <Input
                name="lastName"
                value={searchParams.lastName}
                onChange={handleInputChange}
                placeholder="Enter last name"
                className="bg-gray-900/50 border-gray-700/50 text-white placeholder:text-gray-500 focus:border-indigo-500 focus:ring-indigo-500/20"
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
            className="bg-gray-900/50 border-gray-700/50 text-white placeholder:text-gray-500 focus:border-indigo-500 focus:ring-indigo-500/20"
          />
        </div>
      </div>
      <Button
        type="submit"
        disabled={loading || (type === 'athlete' ?
          (!searchParams.firstName && !searchParams.lastName && !searchParams.teamName) :
          !searchParams.teamName)}
        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-all duration-300 disabled:opacity-50 py-6"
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
  console.log('Result:', result); // Add in ResultCard component before rendering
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
      <div className="flex justify-between items-center px-1">
        <h2 className="text-2xl font-bold text-white">
          {athleteName}
        </h2>
        <Button
          onClick={() => setShowSubscription(true)}
          className="bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white"
        >
          Subscribe for $10/season
        </Button>
      </div>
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
          />
        ))}
      </div>
      <SubscriptionDialog
          isOpen={showSubscription}
          onClose={() => setShowSubscription(false)}
          athleteName={athleteName}
          athleteId={result.doc_id} // or result.athlete_id depending on which you want to use
        />
    </div>
  );
};
const PhotoSearch = () => {
  const [activeTab, setActiveTab] = useState('athlete');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedMeets, setExpandedMeets] = useState(new Set([0]));

   const { user } = React.useContext(AuthContext);


  // Clear results when switching tabs
  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setResults([]); // Clear results when switching tabs
    setError('');
  };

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
          <Tabs defaultValue="athlete" className="w-full" onValueChange={handleTabChange}>
            <TabsList className="grid w-full grid-cols-3 mb-8 bg-gray-800/50">
              <TabsTrigger value="athlete">
                Athlete Photos
              </TabsTrigger>
              <TabsTrigger value="team">
                Team Photos
              </TabsTrigger>
              {user && (
                <TabsTrigger value="your-photos">
                  Your Photos
                </TabsTrigger>
              )}
            </TabsList>
            
            <TabsContent value="athlete">
              <SearchForm type="athlete" onSearch={handleSearch} loading={loading} />
            </TabsContent>
            
            <TabsContent value="team">
              <SearchForm type="team" onSearch={handleSearch} loading={loading} />
            </TabsContent>
            
            <TabsContent value="your-photos">
              <YourPhotos />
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