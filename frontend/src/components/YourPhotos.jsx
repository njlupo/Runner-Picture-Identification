import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from './auth/AuthComponents';
import { db } from '../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Loader2, Grid, CreditCard, Calendar } from 'lucide-react';
import PhotoGrid from './PhotoGrid';
import PhotoCards from './PhotoCards';
import ProfileBanner from './profileComponents/ProfileBanner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { API_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api";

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

        const response = await apiFetch(`${API_URL}/api/athletes/search`, {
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
      <div className="flex justify-center items-center min-h-[200px] md:min-h-[300px]">
        <Loader2 className="w-6 h-6 md:w-8 md:h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-6 md:py-12 px-4">
        <h2 className="text-lg md:text-xl font-semibold text-white mb-2">
          {error === 'No registered athlete found' ? 
            'You haven\'t registered as an athlete yet' : 
            'Error loading photos'}
        </h2>
        <p className="text-sm md:text-base text-gray-400">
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
        <ProfileBanner
          profilePhoto={profilePhoto}
          athleteName={athleteName}
          teamName={teamName}
          totalPhotos={meetSections.reduce((acc, meet) => acc + (meet.photos?.length || 0), 0)}
          totalMeets={meetSections.length}
        />
      );
    }

    if (showOnlyContent) {
      return (
        <Tabs defaultValue="grid" className="w-full px-2 md:px-4 pt-2 md:pt-4">
          <div className="flex justify-end mb-3 md:mb-4 mt-20 md:mt-0">
            <TabsList className="bg-gray-800/50 p-1 sticky md:static top-8 z-20">
              <TabsTrigger 
                value="grid"
                className="data-[state=active]:bg-indigo-600 text-xs md:text-sm px-2 md:px-3 py-1 md:py-1.5"
              >
                <Grid className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1 md:mr-2" />
                <span className="hidden sm:inline">Grid View</span>
              </TabsTrigger>
              <TabsTrigger 
                value="cards"
                className="data-[state=active]:bg-indigo-600 text-xs md:text-sm px-2 md:px-3 py-1 md:py-1.5"
              >
                <CreditCard className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1 md:mr-2" />
                <span className="hidden sm:inline">Card View</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="grid" className="space-y-3 md:space-y-4">
            {meetSections.map((meet) => (
              <div key={meet.meet_id} className="bg-[#0e1117] rounded-lg md:rounded-xl border border-gray-800/50 overflow-hidden">
                <div className="w-full p-2.5 md:p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4">
                    <div className="flex items-center gap-2 md:gap-4">
                      <Calendar className="w-4 h-4 md:w-5 md:h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <h3 className="text-sm md:text-lg font-medium text-gray-200 line-clamp-1">
                          {meet.meet_name || meet.meet_id}
                        </h3>
                        <p className="text-xs md:text-sm text-gray-400">
                          {new Date(meet.meet_date).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs md:text-sm text-gray-400">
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

          <TabsContent value="cards" className="space-y-3 md:space-y-4">
            {meetSections.map((meet) => (
              <div key={meet.meet_id} className="bg-[#0e1117] rounded-lg md:rounded-xl border border-gray-800/50 overflow-hidden">
                <div className="w-full p-2.5 md:p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4">
                    <div className="flex items-center gap-2 md:gap-4">
                      <Calendar className="w-4 h-4 md:w-5 md:h-5 text-gray-400 flex-shrink-0" />
                      <div>
                        <h3 className="text-sm md:text-lg font-medium text-gray-200 line-clamp-1">
                          {meet.meet_name || meet.meet_id}
                        </h3>
                        <p className="text-xs md:text-sm text-gray-400">
                          {new Date(meet.meet_date).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs md:text-sm text-gray-400 mt-1 sm:mt-0">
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