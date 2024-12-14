import React from 'react';
import TestCard from '@/components/sportsCards/testCard';
import RetroCard from '@/components/sportsCards/RetroCard';
import FlippableCard from '@/components/sportsCards/FlippableCard';

const PhotoCards = ({ photos, meetName, athleteName, teamName }) => {
  return (
    <div className="p-4">
      <div className="space-y-12">
        {photos.map((photo) => {
          const athlete = {
            name: athleteName,
            event: meetName,
            time: photo.metadata?.time || "N/A",
            placement: photo.metadata?.placement || "N/A",
            bibNumber: photo.metadata?.bib_number || "N/A",
            imageUrl: photo.url,
            age: photo.metadata?.age || "N/A",
            division: photo.metadata?.division || "N/A",
            location: teamName,
            stats: {
              pacePerMile: photo.metadata?.pace_per_mile || "N/A",
              avgHeartRate: photo.metadata?.heart_rate || "N/A",
              elevation: photo.metadata?.elevation || "N/A",
              prevPR: photo.metadata?.previous_pr || "N/A",
              splits: photo.metadata?.splits?.split(',') || ["N/A"]
            }
          };

          return (
            <div key={photo.id} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div>
                  <div className="mb-2 text-center">
                    <span className="text-white/80 text-sm font-medium">Modern Style</span>
                  </div>
                  <TestCard athlete={athlete} />
                </div>
                
                <div>
                  <div className="mb-2 text-center">
                    <span className="text-white/80 text-sm font-medium">Retro Style</span>
                  </div>
                  <RetroCard athlete={athlete} />
                </div>
                
                <div>
                  <div className="mb-2 text-center">
                    <span className="text-white/80 text-sm font-medium">Flippable Style</span>
                  </div>
                  <FlippableCard athlete={athlete} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PhotoCards;