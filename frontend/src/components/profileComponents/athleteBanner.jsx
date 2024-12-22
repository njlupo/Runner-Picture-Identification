import React from 'react';
import { UserCircle } from 'lucide-react';

const AthleteBanner = ({ 
  athlete,
  getProfilePhoto,
  onSubscribe
}) => {
  if (!athlete) return null;

  return (
    <div className="flex flex-col w-full pt-4 md:pt-8">
      <div className="flex flex-col md:flex-row items-center gap-4 md:gap-8 px-4 md:px-8">
        {/* Profile Image - Matching TeamBanner styling */}
        <div className="relative group shrink-0">
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-blue-400 to-blue-600 blur-lg opacity-50 group-hover:opacity-70 transition-opacity duration-300" />
          <div className="w-32 h-32 md:w-48 md:h-48 lg:w-56 lg:h-56 rounded-full flex items-center justify-center bg-gradient-to-b from-slate-200 to-blue-800 p-1">
            <div className="relative w-full h-full rounded-full flex items-center justify-center bg-gradient-to-b from-slate-300 to-blue-900 overflow-hidden">
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/30 via-transparent to-black/30" />
              
              <div className="w-full h-full rounded-full overflow-hidden bg-gray-900 flex items-center justify-center ring-2 md:ring-4 ring-gray-800/40 shadow-2xl transform group-hover:scale-105 transition-transform duration-300">
                {getProfilePhoto(athlete) ? (
                  <img 
                    src={getProfilePhoto(athlete)} 
                    alt={`${athlete.personal_info.first_name} ${athlete.personal_info.last_name}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserCircle className="w-16 md:w-24 h-16 md:h-24 text-gray-700" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Info Container */}
        <div className="flex flex-col gap-3 md:gap-6 text-center md:text-left">
          {/* Name and Team */}
          <div className="space-y-1 md:space-y-2">
            <div className="relative overflow-hidden">
              <h2 className="text-2xl md:text-4xl lg:text-5xl font-bold text-white">
                {athlete.personal_info.first_name} {athlete.personal_info.last_name}
              </h2>
              <div className="absolute inset-0 w-[200%] animate-[shine_4s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12" />
            </div>
            <p className="text-sm md:text-lg text-gray-400 font-medium">
              {athlete?.team_info?.team_name || athlete?.team_name || 'Unknown Team'}
            </p>
          </div>

          {/* Subscribe Button - Better positioned for mobile */}
          <div className="w-full md:w-auto">
            <button
              onClick={onSubscribe}
              className="w-full md:w-auto px-6 py-2.5 md:px-8 md:py-3
                       relative inline-flex items-center justify-center
                       text-base md:text-lg font-semibold text-white
                       rounded-lg md:rounded-xl
                       border-2 border-gray-300
                       transition-all duration-300
                       hover:scale-105 active:scale-100
                       focus:outline-none focus:ring-2 focus:ring-red-500 group"
            >
              <div className="absolute inset-0 rounded-lg bg-black" />
              <div className="absolute inset-0 rounded-lg bg-red-900 
                           transition-all duration-300
                           group-hover:bg-gradient-to-r group-hover:from-red-600 group-hover:to-red-900" />
              
              <span className="relative z-10">Subscribe for $10/season</span>
              
              {/* Shine effect */}
              <div className="absolute inset-0 overflow-hidden rounded-lg">
                <div className="absolute inset-0 w-[200%] animate-[shine_3s_ease-in-out_infinite] 
                             bg-gradient-to-r from-transparent via-white/20 to-transparent
                             -translate-x-full" />
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AthleteBanner;