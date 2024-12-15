import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, MapPin, Star } from 'lucide-react';

const FlippableCard = ({ athlete }) => {
  const [isFlipped, setIsFlipped] = useState(false);

  const toggleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  return (
    <div className="card-container">
      <style>{`
        .card-container {
          perspective: 1000px;
          height: 650px;
        }
        
        .card-inner {
          position: relative;
          width: 100%;
          height: 100%;
          text-align: center;
          transition: transform 0.8s cubic-bezier(0.4, 0, 0.2, 1);
          transform-style: preserve-3d;
        }
        
        .card-inner.flipped {
          transform: rotateY(180deg);
        }
        
        .card-front, .card-back {
          position: absolute;
          width: 100%;
          height: 100%;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
          border-radius: 24px;
        }
        
        .card-front {
          z-index: 2;
          transform: rotateY(0deg);
        }
        
        .card-back {
          transform: rotateY(180deg);
        }

        .minimal-border {
          border: 4px solid #6366f1;
          border-radius: 24px;
          box-shadow: 0 8px 20px rgba(0,0,0,0.2);
          background: linear-gradient(to bottom, #1e1e2f, #2d2d44);
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1rem;
          padding: 1rem;
        }

        .stat-item {
          padding: 1rem;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
      `}</style>

      <div className={`card-inner ${isFlipped ? 'flipped' : ''}`}>
        {/* Front of Card */}
        <Card className="card-front minimal-border">
          <div className="h-full p-4">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center space-x-2">
                <Star className="w-6 h-6 text-indigo-400" />
                <span className="text-xl font-bold text-white">{athlete.event}</span>
              </div>
              <span className="px-3 py-1 bg-indigo-500/20 rounded-full text-indigo-400 text-sm">
                #{athlete.bibNumber}
              </span>
            </div>

            <div className="relative h-72 rounded-xl overflow-hidden mb-4">
              <img
                src={athlete.imageUrl}
                alt={athlete.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <h3 className="text-xl font-bold text-white mb-1">{athlete.name}</h3>
                <div className="flex items-center text-gray-300 text-sm">
                  <MapPin className="w-4 h-4 mr-1" />
                  <span>{athlete.location}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="bg-indigo-500/10 p-3 rounded-lg">
                <div className="text-sm text-indigo-300 mb-1">TIME</div>
                <div className="text-lg font-bold text-white">{athlete.time}</div>
              </div>
              <div className="bg-indigo-500/10 p-3 rounded-lg">
                <div className="text-sm text-indigo-300 mb-1">PACE</div>
                <div className="text-lg font-bold text-white">{athlete.stats.pacePerMile}</div>
              </div>
              <div className="bg-indigo-500/10 p-3 rounded-lg">
                <div className="text-sm text-indigo-300 mb-1">PLACE</div>
                <div className="text-lg font-bold text-white">{athlete.placement}</div>
              </div>
            </div>

            <Button 
              onClick={toggleFlip}
              className="w-full bg-indigo-500 hover:bg-indigo-600 text-white"
            >
              View Details
            </Button>
          </div>
        </Card>

        {/* Back of Card */}
        <Card className="card-back minimal-border">
          <div className="h-full p-4">
            <div className="flex items-center justify-center space-x-2 mb-6">
              <Trophy className="w-6 h-6 text-indigo-400" />
              <h3 className="text-xl font-bold text-white">Performance Stats</h3>
            </div>

            <div className="space-y-6">
              <div className="bg-indigo-500/10 rounded-lg p-4">
                <h4 className="text-lg font-bold text-white mb-3">Split Times</h4>
                <div className="space-y-2">
                  {athlete.stats.splits.map((split, index) => (
                    <div key={index} className="flex justify-between text-sm">
                      <span className="text-indigo-300">Mile {index + 1}</span>
                      <span className="text-white font-medium">{split}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-indigo-500/10 rounded-lg p-4">
                <h4 className="text-lg font-bold text-white mb-3">Race Details</h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-indigo-300">Previous PR</span>
                    <span className="text-white font-medium">{athlete.stats.prevPR}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-indigo-300">Heart Rate</span>
                    <span className="text-white font-medium">{athlete.stats.avgHeartRate}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-indigo-300">Elevation</span>
                    <span className="text-white font-medium">{athlete.stats.elevation}</span>
                  </div>
                </div>
              </div>
            </div>

            <Button 
              onClick={toggleFlip}
              className="w-full mt-4 bg-indigo-500 hover:bg-indigo-600 text-white"
            >
              Back to Front
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default FlippableCard;