import React from 'react';
import { UserCircle, Camera, Medal, Calendar, Timer } from 'lucide-react';
import { Badge } from "@/components/ui/badge";

const ProfileBanner = ({ 
  profilePhoto, 
  athleteName, 
  teamName, 
  totalPhotos, 
  totalMeets,
  personalBests = []
}) => {
  return (
    <div className="relative min-h-[400px] md:min-h-[300px] w-full pt-8 md:pt-0">
      {/* Base Layer for Glow Effects */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/20 to-transparent" />
      
      {/* Content Container */}
      <div className="relative h-full z-10">
        <div className="max-w-7xl mx-auto px-4 h-full py-6 md:py-8">
          <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-12">
            {/* Profile Photo Section with Halo */}
            <div className="relative mx-auto md:mx-0 shrink-0">
              {/* Outer Halo Ring - Scaled down on mobile */}
              <div className="absolute -inset-3 md:-inset-4 rounded-full bg-gradient-to-r from-red-500/20 to-red-500/5 blur-lg" />
              <div className="absolute -inset-2 md:-inset-3 rounded-full bg-gradient-to-r from-red-500/10 to-transparent blur-md" />
              
              {/* Inner Glow - Adjusted for mobile */}
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-red-500/20 via-red-500/10 to-transparent blur-sm" />
              
              {/* Profile Container - Smaller on mobile */}
              <div className="relative h-32 w-32 md:h-48 md:w-48 rounded-full overflow-hidden border border-white/10">
                {profilePhoto ? (
                  <img 
                    src={profilePhoto} 
                    alt={athleteName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-gray-900 to-gray-800 flex items-center justify-center">
                    <UserCircle className="h-16 w-16 md:h-24 md:w-24 text-gray-700" />
                  </div>
                )}
              </div>
            </div>

            {/* Info Section */}
            <div className="flex flex-col gap-3 md:gap-6 text-center md:text-left">
              <div>
                <Badge 
                  variant="secondary" 
                  className="bg-white/5 text-white hover:bg-white/10 mb-2 md:mb-3 border-0 text-xs md:text-sm"
                >
                  Track & Field
                </Badge>
                
                <h1 className="text-2xl md:text-5xl font-bold text-white mb-1 md:mb-3 tracking-tight">
                  {athleteName}
                </h1>
                <p className="text-base md:text-xl text-white/70 font-light">
                  {teamName}
                </p>
              </div>

              {/* Stats - More compact on mobile */}
              <div className="flex flex-wrap justify-center md:justify-start gap-2 md:gap-4">
                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-2.5 md:px-4 py-1.5 md:py-2.5 border border-white/5">
                  <Camera className="w-3.5 h-3.5 md:w-5 md:h-5 mr-1.5 md:mr-3 text-red-500/80" />
                  <span className="text-xs md:text-base font-medium">{totalPhotos} Photos</span>
                </div>

                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-2.5 md:px-4 py-1.5 md:py-2.5 border border-white/5">
                  <Medal className="w-3.5 h-3.5 md:w-5 md:h-5 mr-1.5 md:mr-3 text-red-500/80" />
                  <span className="text-xs md:text-base font-medium">{totalMeets} Meets</span>
                </div>

                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-2.5 md:px-4 py-1.5 md:py-2.5 border border-white/5">
                  <Calendar className="w-3.5 h-3.5 md:w-5 md:h-5 mr-1.5 md:mr-3 text-red-500/80" />
                  <span className="text-xs md:text-base font-medium">Since 2024</span>
                </div>
              </div>

              {/* Personal Bests - Improved mobile layout */}
              {personalBests.length > 0 && (
                <div className="flex flex-wrap justify-center md:justify-start gap-2 md:gap-4">
                  {personalBests.map((pb, index) => (
                    <div 
                      key={index} 
                      className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-2.5 md:px-4 py-1.5 md:py-2 border border-white/5"
                    >
                      <Timer className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5 md:mr-2 text-red-500/80" />
                      <span className="text-xs md:text-sm">
                        <span className="font-semibold">{pb.event}:</span> {pb.time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileBanner;