import React from 'react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { UserCircle } from 'lucide-react';

const AthleteSelectionScreen = ({ athletes, onSelectAthlete, onBack }) => {
  const getProfilePhoto = (athlete) => {
    if (athlete?.competition_history?.entries) {
      const firstPhotoEntry = athlete.competition_history.entries.find(entry => entry.photos?.length > 0);
      return firstPhotoEntry?.photos[0]?.url;
    }
    return null;
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4">
      <div className="flex items-center mb-6">
        <Button
          onClick={onBack}
          variant="ghost"
          className="text-gray-400 hover:text-white"
        >
          ← Back to Search
        </Button>
      </div>
      
      <h2 className="text-2xl font-bold text-white mb-6 text-center">
        Select Your Profile
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {athletes.map((athlete, index) => (
          <Card 
            key={index}
            className="bg-gray-900/60 border-gray-800/30 hover:border-gray-700/50 cursor-pointer transform hover:scale-105 transition-all duration-200"
            onClick={() => onSelectAthlete(athlete)}
          >
            <CardContent className="p-6">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-800 flex items-center justify-center ring-4 ring-gray-800">
                  {getProfilePhoto(athlete) ? (
                    <img 
                      src={getProfilePhoto(athlete)} 
                      alt={`${athlete.personal_info.first_name} ${athlete.personal_info.last_name}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserCircle className="w-16 h-16 text-gray-600" />
                  )}
                </div>
                
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-white">
                    {athlete.personal_info.first_name} {athlete.personal_info.last_name}
                  </h3>
                  <p className="text-gray-400 mt-1">
                    {athlete.team_info?.team_name || athlete.team_name || 'Unknown Team'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default AthleteSelectionScreen;