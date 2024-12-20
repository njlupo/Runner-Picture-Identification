import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UserCircle, X } from "lucide-react";

const TeamPhotoModal = ({ 
  isOpen, 
  onClose, 
  photo, 
  onAthleteClick,
  teamName 
}) => {
  const [athleteProfiles, setAthleteProfiles] = useState({});

  useEffect(() => {
    // Fetch athlete profiles when photo changes
    const fetchAthleteProfiles = async () => {
      if (!photo?.athletes) return;

      const profiles = {};
      for (const athlete of photo.athletes) {
        try {
          const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/athletes/search', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              first_name: athlete.first_name,
              last_name: athlete.last_name,
              team_name: teamName
            })
          });

          if (response.ok) {
            const data = await response.json();
            if (data?.[0]?.competition_history?.entries) {
              const firstPhotoEntry = data[0].competition_history.entries.find(
                entry => entry.photos?.length > 0
              );
              if (firstPhotoEntry?.photos?.[0]?.url) {
                profiles[`${athlete.first_name} ${athlete.last_name}`] = {
                  photoUrl: firstPhotoEntry.photos[0].url,
                  teamName: data[0].team_info?.team_name || teamName
                };
              }
            }
          }
        } catch (error) {
          console.error('Error fetching athlete profile:', error);
        }
      }
      setAthleteProfiles(profiles);
    };

    if (isOpen && photo) {
      fetchAthleteProfiles();
    }
  }, [photo, isOpen, teamName]);

  if (!photo) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl bg-[#0e1117] border border-gray-800">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white">Photo Details</DialogTitle>
          <button 
            onClick={onClose}
            className="absolute right-4 top-4 p-1 hover:bg-gray-800/50 rounded-full"
          >
            <X className="h-4 w-4 text-gray-400" />
          </button>
        </DialogHeader>
        
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Main Photo */}
          <div className="flex-1">
            <div className="relative w-full h-[600px] bg-black/20 rounded-lg overflow-hidden">
              <img 
                src={photo.url} 
                alt="Team Photo" 
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          {/* Athletes Sidebar */}
          <div className="lg:w-80 flex flex-col">
            <div className="bg-gray-900/50 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-4">
                Athletes in Photo
              </h3>
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                {photo.athletes?.map((athlete, index) => {
                  const fullName = `${athlete.first_name} ${athlete.last_name}`;
                  const profile = athleteProfiles[fullName];

                  return (
                    <button
                      key={index}
                      onClick={() => onAthleteClick(athlete)}
                      className="w-full flex items-center gap-3 p-3 rounded-lg
                               bg-gray-800/50 hover:bg-gray-800 
                               border border-gray-700/50 hover:border-gray-600
                               transition-all duration-200 group"
                    >
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-800 flex-shrink-0">
                        {profile?.photoUrl ? (
                          <img 
                            src={profile.photoUrl} 
                            alt={fullName} 
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <UserCircle className="w-8 h-8 text-gray-600" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-start">
                        <span className="text-white font-medium group-hover:text-indigo-400 transition-colors">
                          {fullName}
                        </span>
                        {profile?.teamName && (
                          <span className="text-sm text-gray-400">
                            {profile.teamName}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TeamPhotoModal;