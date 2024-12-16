import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, MapPin, Star } from 'lucide-react';
import CartoonFilters from './CartoonFilters';

const TestCard = ({ athlete }) => {
  const [isFlipped, setIsFlipped] = useState(false);

  const toggleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const getCurrentYear = () => new Date().getFullYear();

  return (
    <div className="card-container">
      <CartoonFilters />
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
        
        .card-front,
        .card-back {
          position: absolute;
          width: 100%;
          height: 100%;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
          border-radius: 24px;
          transform-style: preserve-3d;
        }
        
        .card-front {
          z-index: 2;
          transform: rotateY(0deg);
        }
        
        .card-back {
          transform: rotateY(180deg);
        }

        .cartoon-border {
          border: 12px solid #FFD700;
          border-radius: 24px;
          box-shadow: 
            0 0 0 4px #FF6B6B,
            0 8px 20px rgba(0,0,0,0.15),
            0 20px 40px rgba(0,0,0,0.2);
          animation: float 6s ease-in-out infinite;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }

        .cartoon-bg {
          background: 
            radial-gradient(circle at 10% 20%, #FFD700 0%, transparent 20%),
            radial-gradient(circle at 90% 80%, #FF6B6B 0%, transparent 20%),
            #fff;
        }

        .cartoon-header {
          background: linear-gradient(45deg, #FF6B6B, #FF8E53);
          border-radius: 16px 16px 0 0;
          position: relative;
          overflow: hidden;
        }

        .cartoon-header::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='50' cy='50' r='40' fill='none' stroke='rgba(255,255,255,0.2)' stroke-width='8' /%3E%3C/svg%3E");
          background-size: 30px 30px;
          opacity: 0.3;
        }

        .stats-box {
          background: #fff;
          border-radius: 16px;
          border: 3px solid #FFD700;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
          position: relative;
          overflow: hidden;
        }

        .stats-box::before {
          content: '';
          position: absolute;
          inset: 0;
          background: 
            repeating-linear-gradient(
              45deg,
              rgba(255, 214, 0, 0.1),
              rgba(255, 214, 0, 0.1) 10px,
              transparent 10px,
              transparent 20px
            );
        }

        .image-container {
          position: relative;
          height: 400px;
          overflow: hidden;
          border-radius: 16px;
          border: 3px solid #FFD700;
          margin: 16px;
        }

        .cartoon-effect {
          position: relative;
          width: 100%;
          height: 100%;
        }

        .cartoon-image {
          filter: url(#cartoon-edges);
          /* Remove the additional contrast/saturate/brightness filters if they're too strong */
        }

        .cartoon-effect {
          position: relative;
          width: 100%;
          height: 100%;
        }

        /* Add subtle halftone effect */
        .cartoon-effect::after {
          content: '';
          position: absolute;
          inset: 0;
          background-image: radial-gradient(
            circle at 2px 2px,
            rgba(0, 0, 0, 0.05) 1px,
            transparent 1px
          );
          background-size: 4px 4px;
          z-index: 2;
          opacity: 0.3;
        }

        .cartoon-effect::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(
            45deg,
            rgba(255, 255, 255, 0.1) 0%,
            rgba(255, 255, 255, 0) 100%
          );
          z-index: 2;
        }

        .cartoon-effect::after {
          content: '';
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(
            45deg,
            rgba(0, 0, 0, 0.05) 0px,
            rgba(0, 0, 0, 0) 1px
          );
          z-index: 3;
        }

        .trophy-badge {
          position: absolute;
          bottom: 1rem;
          right: 1rem;
          width: 60px;
          height: 60px;
          background: #FFD700;
          border: 4px solid #fff;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          transform: rotate(-15deg);
          box-shadow: 0 4px 8px rgba(0,0,0,0.2);
          animation: bounce 2s infinite;
        }

        @keyframes bounce {
          0%, 100% { transform: rotate(-15deg) scale(1); }
          50% { transform: rotate(-15deg) scale(1.1); }
        }

        .stat-value {
          font-size: 1.25rem;
          font-weight: bold;
          color: #FF6B6B;
          text-shadow: 1px 1px 0 #fff;
        }
      `}</style>

      <div className={`card-inner ${isFlipped ? 'flipped' : ''}`}>
        {/* Front of Card */}
        <Card className="card-front cartoon-border">
          <div className="h-full cartoon-bg">
            {/* Header */}
            <div className="cartoon-header p-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-2">
                  <Star className="w-8 h-8 text-white" />
                  <span className="text-2xl font-bold tracking-wide text-white">{athlete.event}</span>
                </div>
                <div className="bg-white px-4 py-2 rounded-full transform rotate-2">
                  <span className="font-mono font-bold text-orange-500">#{athlete.bibNumber}</span>
                </div>
              </div>
            </div>

            {/* Image Section */}
            <div className="image-container">
              <div className="cartoon-effect">
                <img
                  src={athlete.imageUrl}
                  alt={athlete.name}
                  className="w-full h-full object-cover cartoon-image"
                />
              </div>
              <div className="absolute bottom-4 left-4 z-10 bg-white/90 p-3 rounded-lg">
                <h3 className="text-2xl font-black text-orange-500 tracking-tight mb-1">{athlete.name}</h3>
                <div className="flex items-center text-gray-600">
                  <MapPin className="w-4 h-4 mr-1" />
                  <span>{athlete.location}</span>
                </div>
              </div>
              <div className="trophy-badge">
                <Trophy className="w-8 h-8 text-orange-500" />
              </div>
            </div>

            {/* Stats Section */}
            <div className="p-4">
              <div className="stats-box p-4">
                <div className="grid grid-cols-3 gap-4 relative z-10">
                  <div className="text-center">
                    <div className="text-sm font-bold text-gray-500 mb-1">FINISH TIME</div>
                    <div className="stat-value">{athlete.time}</div>
                  </div>
                  <div className="text-center border-l border-r border-yellow-300">
                    <div className="text-sm font-bold text-gray-500 mb-1">PACE/MILE</div>
                    <div className="stat-value">{athlete.stats.pacePerMile}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-bold text-gray-500 mb-1">PLACE</div>
                    <div className="stat-value">{athlete.placement}</div>
                  </div>
                </div>
              </div>

              <Button 
                onClick={toggleFlip}
                className="w-full mt-4 bg-gradient-to-r from-orange-500 to-orange-400 hover:from-orange-600 hover:to-orange-500 text-white rounded-xl text-lg font-bold shadow-lg transform hover:scale-105 transition-transform"
              >
                View Career Stats
              </Button>
            </div>
          </div>
        </Card>

        {/* Back of Card */}
        <Card className="card-back cartoon-border">
          <div className="h-full cartoon-bg">
            <div className="cartoon-header p-4">
              <h3 className="text-2xl font-bold text-white text-center">Career Statistics</h3>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="stats-box p-4">
                <h4 className="text-xl font-bold text-orange-500 mb-4">Mile Split Times</h4>
                {athlete.stats.splits.map((split, index) => (
                  <div key={index} className="flex justify-between py-2 border-b last:border-0 border-yellow-300">
                    <span className="font-mono text-gray-600">Mile {index + 1}</span>
                    <span className="font-mono font-bold text-orange-500">{split}</span>
                  </div>
                ))}
              </div>

              <div className="stats-box p-4">
                <h4 className="text-xl font-bold text-orange-500 mb-4">Personal Records</h4>
                <div className="space-y-3">
                  <div className="flex justify-between items-center border-b border-yellow-300 pb-2">
                    <span className="font-mono text-gray-600">Previous PR</span>
                    <span className="font-mono font-bold text-orange-500">{athlete.stats.prevPR}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-yellow-300 pb-2">
                    <span className="font-mono text-gray-600">Heart Rate</span>
                    <span className="font-mono font-bold text-orange-500">{athlete.stats.avgHeartRate}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-gray-600">Elevation</span>
                    <span className="font-mono font-bold text-orange-500">{athlete.stats.elevation}</span>
                  </div>
                </div>
              </div>

              <Button 
                onClick={toggleFlip}
                className="w-full bg-gradient-to-r from-orange-500 to-orange-400 hover:from-orange-600 hover:to-orange-500 text-white rounded-xl text-lg font-bold shadow-lg transform hover:scale-105 transition-transform"
              >
                Back to Front
              </Button>

              <div className="text-center text-sm text-gray-500">
                ©{getCurrentYear()} Runner Card Series • #{athlete.bibNumber.padStart(4, '0')}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default TestCard;