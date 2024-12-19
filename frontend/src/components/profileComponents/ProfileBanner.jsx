import React from 'react';
import { UserCircle, Camera, Medal, Calendar, Timer } from 'lucide-react';
import { Badge } from "@/components/ui/badge";

const ProfileBanner = ({ 
  profilePhoto, 
  athleteName, 
  teamName, 
  totalPhotos, 
  totalMeets,
  personalBests = [] // Array of {event: string, time/distance: string}
}) => {
  return (
    <div className="relative h-[300px] w-full">
      {/* Base Layer for Glow Effects */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/20 to-transparent" />
      
      {/* Content Container */}
      <div className="relative h-full z-10">
        <div className="max-w-7xl mx-auto px-4 h-full flex items-center">
          <div className="flex items-center gap-12">
            {/* Profile Photo Section with Halo */}
            <div className="relative">
              {/* Outer Halo Ring */}
              <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-red-500/20 to-red-500/5 blur-xl" />
              <div className="absolute -inset-3 rounded-full bg-gradient-to-r from-red-500/10 to-transparent blur-md" />
              
              {/* Inner Glow */}
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-red-500/20 via-red-500/10 to-transparent blur-sm" />
              
              {/* Profile Container */}
              <div className="relative h-56 w-56 rounded-full overflow-hidden border border-white/10">
                {profilePhoto ? (
                  <img 
                    src={profilePhoto} 
                    alt={athleteName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-gray-900 to-gray-800 flex items-center justify-center">
                    <UserCircle className="h-32 w-32 text-gray-700" />
                  </div>
                )}
              </div>
            </div>

            {/* Info Section */}
            <div className="flex flex-col gap-6">
              <div>
                <Badge 
                  variant="secondary" 
                  className="bg-white/5 text-white hover:bg-white/10 mb-3 border-0"
                >
                  Track & Field
                </Badge>
                
                <h1 className="text-6xl font-bold text-white mb-3 tracking-tight">
                  {athleteName}
                </h1>
                <p className="text-xl text-white/70 font-light">
                  {teamName}
                </p>
              </div>

              {/* Stats */}
              <div className="flex gap-4">
                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2.5 border border-white/5">
                  <Camera className="w-5 h-5 mr-3 text-red-500/80" />
                  <span className="font-medium">{totalPhotos} Photos</span>
                </div>

                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2.5 border border-white/5">
                  <Medal className="w-5 h-5 mr-3 text-red-500/80" />
                  <span className="font-medium">{totalMeets} Meets</span>
                </div>

                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2.5 border border-white/5">
                  <Calendar className="w-5 h-5 mr-3 text-red-500/80" />
                  <span className="font-medium">Since 2024</span>
                </div>
              </div>

              {/* Personal Bests */}
              {personalBests.length > 0 && (
                <div className="flex gap-4 mt-2">
                  {personalBests.map((pb, index) => (
                    <div 
                      key={index} 
                      className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2 border border-white/5"
                    >
                      <Timer className="w-4 h-4 mr-2 text-red-500/80" />
                      <span className="text-sm">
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