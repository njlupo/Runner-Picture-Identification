import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from './auth/AuthComponents';
import { db } from '../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Loader2, UserCircle, Grid, CreditCard, Calendar, Users } from 'lucide-react';
import PhotoGrid from './PhotoGrid';
import PhotoCards from './PhotoCards';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

const YourPhotos = ({ showOnlyBanner = false, showOnlyContent = false }) => {
  const { user } = useContext(AuthContext);
  const [meetSections, setMeetSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [athleteName, setAthleteName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);

  useEffect(() => {
    const fetchAthletePhotos = async () => {
      if (!user) {
        setLoading(false);
        return;
      }
      
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const userData = userDoc.data();
        
        if (!userData?.registeredAthlete) {
          setError('No registered athlete found');
          setLoading(false);
          return;
        }

        const [firstName, lastName, team] = userData.registeredAthlete
          .split('_')
          .map(part => part.charAt(0).toUpperCase() + part.slice(1));
        
        setTeamName(team);

        const searchBody = {
          first_name: firstName,
          last_name: lastName,
          team_name: team
        };

        const response = await fetch('http://localhost:3001/api/athletes/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(searchBody)
        });

        if (!response.ok) {
          throw new Error(await response.text());
        }
        
        const athletes = await response.json();

        if (!athletes || athletes.length === 0) {
          setError('Athlete data not found');
          setLoading(false);
          return;
        }

        const athleteData = athletes[0];
        setAthleteName(`${athleteData.personal_info.first_name} ${athleteData.personal_info.last_name}`);

        // Set profile photo from first available photo
        const firstPhoto = athleteData.competition_history?.entries?.find(entry => entry.photos?.length > 0)?.photos[0];
        if (firstPhoto) {
          setProfilePhoto(firstPhoto.url);
        }

        // Group photos by meet
        const meetPhotos = [];
        athleteData.competition_history?.entries?.forEach(entry => {
          if (entry.photos?.length) {
            meetPhotos.push({
              meet_id: entry.meet_id,
              meet_name: entry.meet_name,
              meet_date: entry.meet_date,
              photos: entry.photos.map(photo => ({
                ...photo,
                athletes: [{
                  first_name: athleteData.personal_info.first_name,
                  last_name: athleteData.personal_info.last_name
                }]
              }))
            });
          }
        });

        // Sort meets by date
        meetPhotos.sort((a, b) => new Date(b.meet_date) - new Date(a.meet_date));

        setMeetSections(meetPhotos);
      } catch (error) {
        console.error('Error fetching photos:', error);
        setError(error.message || 'Failed to load photos');
      } finally {
        setLoading(false);
      }
    };

    setMeetSections([]);
    setLoading(true);
    setError(null);
    setAthleteName('');

    fetchAthletePhotos();
  }, [user]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-white mb-2">
          {error === 'No registered athlete found' ? 
            'You haven\'t registered as an athlete yet' : 
            'Error loading photos'}
        </h2>
        <p className="text-gray-400">
          {error === 'No registered athlete found' ?
            'Search for your name and register to access your photos.' :
            'Please try again later.'}
        </p>
      </div>
    );
  }

  if (!error) {
    if (showOnlyBanner) {
      return (
        <div className="flex items-center h-full">
          <div className="flex items-center gap-12 pl-4">
            <div className="w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#dadadc] to-[#181aba]">
              <div className="relative w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#a3a0a0] to-[#17216b] shadow-lg">
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/40 via-transparent to-transparent"></div>
                <div className="w-52 h-52 rounded-full overflow-hidden bg-gray-800 flex items-center justify-center shadow-xl ring-4 ring-gray-900/20">
                  {profilePhoto ? (
                    <img 
                      src={profilePhoto} 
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
                {athleteName}
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-2xl text-gray-400">|</span>
                <p className="text-2xl text-gray-300 font-medium">
                  {teamName}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-2xl text-gray-300">
                  {meetSections.reduce((acc, meet) => acc + (meet.photos?.length || 0), 0)} Photos
                </p>
                <span className="text-2xl text-gray-400">|</span>
                <p className="text-2xl text-gray-300">
                  {meetSections.length} Meets
                </p>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (showOnlyContent) {
      return (
        <Tabs defaultValue="grid" className="w-full">
          <div className="flex justify-end mb-4">
            <TabsList className="bg-gray-800/50">
              <TabsTrigger 
                value="grid"
                className="data-[state=active]:bg-indigo-600"
              >
                <Grid className="w-4 h-4 mr-2" />
                Grid View
              </TabsTrigger>
              <TabsTrigger 
                value="cards"
                className="data-[state=active]:bg-indigo-600"
              >
                <CreditCard className="w-4 h-4 mr-2" />
                Card View
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="grid" className="space-y-4">
            {meetSections.map((meet) => (
              <div key={meet.meet_id} className="bg-[#0e1117] rounded-xl border border-gray-800/50 overflow-hidden">
                <div className="w-full p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Calendar className="w-5 h-5 text-gray-400" />
                      <div>
                        <h3 className="text-lg font-medium text-gray-200">
                          {meet.meet_name || meet.meet_id}
                        </h3>
                        <p className="text-sm text-gray-400">
                          {new Date(meet.meet_date).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm text-gray-400">
                      {meet.photos?.length || 0} photos
                    </span>
                  </div>
                </div>
                <div className="p-2 pt-0">
                  <PhotoGrid
                    photos={meet.photos || []}
                    meetName={meet.meet_name || meet.meet_id}
                    athleteName={athleteName}
                    hideNames={true}
                  />
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="cards" className="space-y-4">
            {meetSections.map((meet) => (
              <div key={meet.meet_id} className="bg-[#0e1117] rounded-xl border border-gray-800/50 overflow-hidden">
                <div className="w-full p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Calendar className="w-5 h-5 text-gray-400" />
                      <div>
                        <h3 className="text-lg font-medium text-gray-200">
                          {meet.meet_name || meet.meet_id}
                        </h3>
                        <p className="text-sm text-gray-400">
                          {new Date(meet.meet_date).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm text-gray-400">
                      {meet.photos?.length || 0} photos
                    </span>
                  </div>
                </div>
                <PhotoCards
                  photos={meet.photos || []}
                  meetName={meet.meet_name || meet.meet_id}
                  athleteName={athleteName}
                  teamName={teamName}
                />
              </div>
            ))}
          </TabsContent>
        </Tabs>
      );
    }
  }

  return null;
};

export default YourPhotos;