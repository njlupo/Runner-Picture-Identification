import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { X, UserCircle, Calendar, Users } from "lucide-react";

const PhotoModal = ({ 
  isOpen, 
  onClose, 
  photo, 
  athleteName,
  meetName,
  teamName
}) => {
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
                alt={`${athleteName} at ${meetName}`}
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          {/* Info Sidebar */}
          <div className="lg:w-80 flex flex-col">
            <div className="bg-gray-900/50 rounded-lg p-4 space-y-6">
              {/* Athlete Info */}
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">
                  Athlete Details
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 rounded-lg 
                              bg-gray-800/50 border border-gray-700/50">
                    <UserCircle className="w-5 h-5 text-gray-400" />
                    <div className="flex flex-col">
                      <span className="text-white font-medium">
                        {athleteName}
                      </span>
                      {teamName && (
                        <span className="text-sm text-gray-400">
                          {teamName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Meet Info */}
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">
                  Meet Details
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 rounded-lg 
                              bg-gray-800/50 border border-gray-700/50">
                    <Calendar className="w-5 h-5 text-gray-400" />
                    <div className="flex flex-col">
                      <span className="text-white font-medium">
                        {meetName}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Photo Info */}
              {photo.metadata && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">
                    Photo Details
                  </h3>
                  <div className="space-y-2 text-sm text-gray-300">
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