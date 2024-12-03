import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from './auth/AuthComponents';
import { db } from '../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import PhotoGrid from './PhotoGrid';

const YourPhotos = () => {
  const { user } = useContext(AuthContext);
  const [athletePhotos, setAthletePhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [athleteName, setAthleteName] = useState('');
  const [meetName, setMeetName] = useState('');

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

        const [firstName, lastName, teamName] = userData.registeredAthlete
          .split('_')
          .map(part => part.charAt(0).toUpperCase() + part.slice(1));

        const searchBody = {
          first_name: firstName,
          last_name: lastName,
          team_name: teamName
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

        const allPhotos = [];
        athleteData.competition_history?.entries?.forEach(entry => {
          if (entry.photos?.length) {
            allPhotos.push(...entry.photos.map(photo => ({
              ...photo,
              athletes: [{
                first_name: athleteData.personal_info.first_name,
                last_name: athleteData.personal_info.last_name
              }],
              meetName: entry.meet_id
            })));
          }
        });

        setAthletePhotos(allPhotos);
      } catch (error) {
        console.error('Error fetching photos:', error);
        setError(error.message || 'Failed to load photos');
      } finally {
        setLoading(false);
      }
    };

    setAthletePhotos([]);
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

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white mb-6">
        {athleteName}'s Photos
      </h2>
      
      <div className="bg-gray-900/30 rounded-xl border border-indigo-500/20 p-6">
        <PhotoGrid 
          photos={athletePhotos}
          athleteName={athleteName}
          meetName={meetName}
          hideNames={true}
        />
      </div>
    </div>
  );
};

export default YourPhotos;