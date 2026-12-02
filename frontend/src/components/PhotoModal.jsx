import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { X, UserCircle, Calendar, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { API_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api";

const PhotoModal = ({ 
  isOpen, 
  onClose, 
  photo, 
  athleteName,
  meetName,
  teamName,
  onAthleteClick,
  athletes 
}) => {
  const [athleteProfiles, setAthleteProfiles] = useState({});
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const fetchAthleteProfiles = async () => {
      if (!athletes) return;

      const profiles = {};
      for (const athlete of athletes) {
        try {
          const response = await apiFetch(`${API_URL}/api/athletes/search`, {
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

    if (isOpen && athletes) {
      fetchAthleteProfiles();
      setShowDetails(false); // Reset details view when modal opens
    }
  }, [athletes, isOpen, teamName]);

  if (!photo) return null;

  const formatDate = (meetStr) => {
    const dateMatch = meetStr.match(/(\w+)\s+(\d+)(?:st|nd|rd|th),\s+(\d{4})/);
    if (dateMatch) {
      const [_, month, day, year] = dateMatch;
      return `${month} ${day}, ${year}`;
    }
    return meetStr;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl bg-[#0e1117] border border-gray-800 p-0 sm:p-6" onInteractOutside={onClose}>
        {/* Mobile Navigation Header */}
        <div className="flex items-center justify-between p-4 sm:hidden border-b border-gray-800">
          {showDetails ? (
            <button 
              onClick={() => setShowDetails(false)}
              className="flex items-center text-gray-400"
            >
              <ChevronLeft className="w-5 h-5 mr-1" />
              <span>Back to Photo</span>
            </button>
          ) : (
            <DialogTitle className="text-lg font-bold text-white">Photo</DialogTitle>
          )}
          <button 
            onClick={onClose}
            className="p-2.5 hover:bg-gray-800/50 active:bg-gray-800 rounded-full"
          >
            <X className="h-6 w-6 text-gray-300" />
          </button>
        </div>

        <div className="flex flex-col lg:flex-row">
          {/* Main Photo Section */}
          <div className={`flex-1 ${showDetails ? 'hidden sm:block' : ''}`}>
            <div className="relative w-full h-[calc(100vh-16rem)] sm:h-[600px] bg-black/20 touch-pan-y">
              <img 
                src={photo.url} 
                alt="Meet Photo"
                className="w-full h-full object-contain"
              />
            </div>
            {/* Mobile Details Toggle */}
            <div className="flex sm:hidden justify-center p-4 border-t border-gray-800">
              <Button
                onClick={() => setShowDetails(true)}
                variant="outline"
                className="w-full text-white border-gray-700"
              >
                View Details
              </Button>
            </div>
          </div>

          {/* Info Sidebar - Only shown on mobile when details are toggled */}
          <div className={`lg:w-80 ${showDetails ? 'block' : 'hidden sm:block'}`}>
            <div className="bg-gray-900/50 rounded-lg p-4 space-y-6 h-[calc(100vh-10rem)] sm:h-auto overflow-y-auto">
              {/* Athletes Section */}
              {athletes && athletes.length > 0 && (
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">
                    Athletes in Photo
                  </h3>
                  <div className="space-y-2 sm:space-y-3 max-h-[40vh] sm:max-h-[500px] overflow-y-auto pr-2">
                    {athletes.map((athlete, index) => {
                      const fullName = `${athlete.first_name} ${athlete.last_name}`;
                      const profile = athleteProfiles[fullName];

                      return (
                        <button
                          key={index}
                          onClick={() => {
                            onAthleteClick?.(athlete);
                            setShowDetails(false);
                          }}
                          className="w-full flex items-center gap-3 p-2 sm:p-3 rounded-lg
                                   bg-gray-800/50 hover:bg-gray-800 
                                   border border-gray-700/50 hover:border-gray-600
                                   transition-all duration-200 group"
                        >
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-gray-800 flex-shrink-0">
                            {profile?.photoUrl ? (
                              <img 
                                src={profile.photoUrl} 
                                alt={fullName} 
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <UserCircle className="w-6 h-6 sm:w-8 sm:h-8 text-gray-600" />
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-start">
                            <span className="text-sm sm:text-base text-white font-medium group-hover:text-indigo-400 transition-colors">
                              {fullName}
                            </span>
                            {profile?.teamName && (
                              <span className="text-xs sm:text-sm text-gray-400">
                                {profile.teamName}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Meet Info */}
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">
                  Meet Details
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-2 sm:p-3 rounded-lg 
                              bg-gray-800/50 border border-gray-700/50">
                    <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
                    <div className="flex flex-col">
                      <span className="text-sm sm:text-base text-white font-medium">
                        {formatDate(meetName)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Photo Metadata */}
              {photo.metadata && (
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">
                    Photo Details
                  </h3>
                  <div className="space-y-2 text-xs sm:text-sm text-gray-300">
                    {Object.entries(photo.metadata).map(([key, value]) => (
                      <div key={key} className="flex justify-between p-2 rounded bg-gray-800/30">
                        <span className="text-gray-400 capitalize">
                          {key.replace(/_/g, ' ')}:
                        </span>
                        <span>{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PhotoModal;