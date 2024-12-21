import React from 'react';
import { UserCircle } from 'lucide-react';

const AthleteBanner = ({ 
  athlete,
  getProfilePhoto,
  onSubscribe
}) => {
  if (!athlete) return null;

  return (
    <div className="flex items-center gap-12 pl-4">
      <div className="w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#dadadc] to-[#181aba]">
        <div className="relative w-56 h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-[#a3a0a0] to-[#17216b] shadow-lg">
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/40 via-transparent to-transparent"></div>
          <div className="w-52 h-52 rounded-full overflow-hidden bg-gray-800 flex items-center justify-center shadow-xl ring-4 ring-gray-900/20">
            {getProfilePhoto(athlete) ? (
              <img 
                src={getProfilePhoto(athlete)} 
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
          {athlete?.personal_info.first_name} {athlete?.personal_info.last_name}
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-2xl text-gray-400">|</span>
          <p className="text-2xl text-gray-300 font-medium">
            {athlete?.team_info?.team_name || athlete?.team_name || 'Unknown Team'}
          </p>
        </div>
        <div>
          <button
            onClick={onSubscribe}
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
  );
};

export default AthleteBanner;