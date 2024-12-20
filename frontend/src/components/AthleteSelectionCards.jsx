import React from 'react';
import { UserCircle } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';

const AthleteSelectionCards = ({ athletes, onAthleteSelect }) => {
  const getProfilePhoto = (athlete) => {
    if (athlete?.competition_history?.entries) {
      const firstPhotoEntry = athlete.competition_history.entries.find(entry => entry.photos?.length > 0);
      return firstPhotoEntry?.photos[0]?.url;
    }
    return null;
  };

  return (
    <div className="w-full">
      <h2 className="text-2xl font-semibold text-gray-200 mb-6">
        All results for {athletes[0]?.personal_info.first_name} {athletes[0]?.personal_info.last_name}
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {athletes.map((athlete, index) => (
          <Card 
            key={index}
            onClick={() => onAthleteSelect(athlete)}
            className="bg-[#1a1f2c] border-gray-800/50 hover:border-gray-700 cursor-pointer 
                     transform transition-all duration-200 hover:-translate-y-1 hover:shadow-xl
                     group overflow-hidden"
          >
            <CardHeader className="p-6">
              <div className="flex items-center gap-6">
                <div className="w-24 h-24 rounded-full flex items-center justify-center 
                              bg-gradient-to-b from-[#dadadc] to-[#181aba] p-1">
                  <div className="w-full h-full rounded-full overflow-hidden bg-gray-800 
                                ring-2 ring-gray-900/20">
                    {getProfilePhoto(athlete) ? (
                      <img 
                        src={getProfilePhoto(athlete)} 
                        alt={`${athlete.personal_info.first_name} ${athlete.personal_info.last_name}`}
                        className="w-full h-full object-cover transform transition-transform 
                                 duration-300 group-hover:scale-110"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <UserCircle className="w-12 h-12 text-gray-600" />
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex flex-col">
                  <h3 className="text-xl font-semibold text-white group-hover:text-indigo-400 
                               transition-colors">
                    {athlete.personal_info.first_name} {athlete.personal_info.last_name}
                  </h3>
                  <p className="text-gray-400 mt-1">
                    {athlete.team_info?.team_name || 'Unknown Team'}
                  </p>
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="px-6 pb-6 pt-0">
              <div className="flex items-center justify-between text-sm text-gray-400">
                <span>
                  {athlete.competition_history?.entries?.reduce((total, entry) => 
                    total + (entry.photos?.length || 0), 0) || 0} Photos
                </span>
                <span>
                  {athlete.competition_history?.entries?.length || 0} Meets
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default AthleteSelectionCards;