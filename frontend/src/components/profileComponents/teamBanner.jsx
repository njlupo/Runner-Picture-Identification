import React, { useState } from 'react';
import { UserCircle, Users, Camera, CalendarDays, MapPin, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

const TeamBanner = ({ 
  results, 
  currentTeamName,
  getTeamProfilePhoto,
  onAthleteSelect
}) => {
  const [showAthletes, setShowAthletes] = useState(false);
  const totalPhotos = results.reduce((acc, meet) => acc + (meet.photos?.length || 0), 0);
  
  const uniqueAthletes = new Map();
  results.forEach(meet => {
    meet.photos?.forEach(photo => {
      photo.athletes?.forEach(athlete => {
        const key = `${athlete.first_name}_${athlete.last_name}`;
        uniqueAthletes.set(key, athlete);
      });
    });
  });
  
  const sortedAthletes = Array.from(uniqueAthletes.values())
    .sort((a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`));
  
  const teamLocation = 'MA';
  
  return (
    <div className="flex flex-col w-full pt-4 md:pt-8">
      <div className="flex flex-col md:flex-row items-center gap-4 md:gap-8 px-4 md:px-8">
        {/* Profile Image Container - Smaller on mobile */}
        <div className="relative group shrink-0">
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-blue-400 to-blue-600 blur-lg opacity-50 group-hover:opacity-70 transition-opacity duration-300" />
          <div className="w-32 h-32 md:w-48 md:h-48 lg:w-56 lg:h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-slate-200 to-blue-800 p-1">
            <div className="relative w-full h-full rounded-full flex items-center justify-center bg-gradient-to-b from-slate-300 to-blue-900 overflow-hidden">
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/30 via-transparent to-black/30" />
              
              <div className="w-full h-full rounded-full overflow-hidden bg-gray-900 flex items-center justify-center ring-2 md:ring-4 ring-gray-800/40 shadow-2xl transform group-hover:scale-105 transition-transform duration-300">
                {getTeamProfilePhoto(results) ? (
                  <img 
                    src={getTeamProfilePhoto(results)} 
                    alt="Team Profile" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserCircle className="w-16 md:w-24 h-16 md:h-24 text-gray-700" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Text Content */}
        <div className="flex flex-col gap-3 md:gap-6 text-center md:text-left">
          {/* Team Name and Location */}
          <div className="space-y-1 md:space-y-2">
            <div className="relative overflow-hidden">
              <h2 className="text-2xl md:text-4xl lg:text-5xl font-bold text-white uppercase tracking-wide">
                {currentTeamName}
              </h2>
              <div className="absolute inset-0 w-[200%] animate-[shine_4s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12" />
            </div>
            {teamLocation && (
              <div className="flex items-center gap-1 text-gray-400 justify-center md:justify-start">
                <MapPin className="w-3 h-3 md:w-4 md:h-4" />
                <span className="text-xs md:text-sm uppercase tracking-wider">{teamLocation}</span>
              </div>
            )}
          </div>

          {/* Stats Grid - More compact on mobile */}
          <div className="flex items-center justify-center md:justify-start gap-4 md:gap-8">
            {/* Athletes count with button */}
            <button 
              onClick={() => setShowAthletes(!showAthletes)}
              className="flex flex-col items-center hover:opacity-80 transition-opacity"
            >
              <div className="flex items-center gap-1 md:gap-2">
                <Users className="w-4 h-4 md:w-5 md:h-5 text-blue-400" />
                <span className="text-xl md:text-3xl font-bold text-blue-400">
                  {uniqueAthletes.size}
                </span>
                {showAthletes ? 
                  <ChevronUp className="w-3 h-3 md:w-4 md:h-4 text-blue-400" /> : 
                  <ChevronDown className="w-3 h-3 md:w-4 md:h-4 text-blue-400" />
                }
              </div>
              <span className="text-xs uppercase tracking-wider text-gray-400 font-medium">
                Athletes
              </span>
            </button>

            <div className="h-8 md:h-12 w-px bg-gradient-to-b from-transparent via-gray-500 to-transparent" />

            {/* Photos count */}
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1 md:gap-2">
                <Camera className="w-4 h-4 md:w-5 md:h-5 text-blue-400" />
                <span className="text-xl md:text-3xl font-bold text-blue-400">
                  {totalPhotos}
                </span>
              </div>
              <span className="text-xs uppercase tracking-wider text-gray-400 font-medium">
                Photos
              </span>
            </div>

            <div className="h-8 md:h-12 w-px bg-gradient-to-b from-transparent via-gray-500 to-transparent" />

            {/* Meets count */}
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1 md:gap-2">
                <CalendarDays className="w-4 h-4 md:w-5 md:h-5 text-blue-400" />
                <span className="text-xl md:text-3xl font-bold text-blue-400">
                  {results.length}
                </span>
              </div>
              <span className="text-xs uppercase tracking-wider text-gray-400 font-medium">
                {results.length === 1 ? 'Meet' : 'Meets'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Athletes List - Improved grid layout */}
      {showAthletes && (
        <div className="mt-4 md:mt-8 px-4 md:px-8">
          <div className="bg-gray-900/50 rounded-lg p-2 md:p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 md:gap-4">
            {sortedAthletes.map((athlete, index) => (
              <button
                key={index}
                onClick={() => onAthleteSelect(athlete, currentTeamName)}
                className="flex items-center gap-2 md:gap-3 p-2 md:p-3 rounded-lg bg-gray-800/50 hover:bg-gray-800 transition-colors group text-left"
              >
                <div className="w-6 md:w-10 h-6 md:h-10 rounded-full bg-gray-700 flex items-center justify-center text-gray-400">
                  <UserCircle className="w-4 md:w-6 h-4 md:h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs md:text-sm font-medium text-gray-200 truncate group-hover:text-white">
                    {athlete.first_name} {athlete.last_name}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamBanner;