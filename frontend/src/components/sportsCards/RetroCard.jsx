import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, MapPin, Star } from 'lucide-react';

const RetroCard = ({ athlete }) => {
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
        
        .card-front,
        .card-back {
          position: absolute;
          width: 100%;
          height: 100%;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
          border-radius: 16px;
          transform-style: preserve-3d;
        }
        
        .card-front {
          z-index: 2;
          transform: rotateY(0deg);
        }
        
        .card-back {
          transform: rotateY(180deg);
        }

        .retro-90s-border {
          border: 8px solid #FFD700;
          border-radius: 16px;
          box-shadow: 
            0 0 0 2px #000,
            0 8px 20px rgba(0,0,0,0.2);
          position: relative;
          background: #f8f8f8;
          overflow: hidden;
        }

        .diagonal-pattern {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 140px;
          background: repeating-linear-gradient(
            45deg,
            #1e40af,
            #1e40af 10px,
            #2563eb 10px,
            #2563eb 20px
          );
          clip-path: polygon(0 0, 100% 0, 100% 85%, 0 100%);
        }

        .team-name-banner {
          position: absolute;
          top: 95px;
          right: -55px;
          background: #FFD700;
          padding: 8px 70px;
          transform: rotate(45deg);
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
          z-index: 1;
        }

        .image-frame {
          border: 4px solid #1e40af;
          padding: 3px;
          background: #fff;
          position: relative;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }

        .image-frame::after {
          content: '';
          position: absolute;
          inset: 3px;
          box-shadow: inset 0 0 20px rgba(0,0,0,0.3);
          pointer-events: none;
        }

        .stats-box-90s {
          background: #fff;
          border: 2px solid #1e40af;
          position: relative;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .stats-box-90s::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 28px;
          background: #1e40af;
        }

        .vintage-text-90s {
          font-family: "Arial Black", "Arial Bold", Gadget, sans-serif;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .sepia-90s {
          filter: contrast(1.1) saturate(1.1);
        }

        .stat-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 2px;
          background: #1e40af;
          padding: 2px;
          border: 2px solid #1e40af;
        }

        .stat-cell {
          background: #fff;
          padding: 0.5rem;
          text-align: center;
        }

        .race-data-table {
          width: 100%;
          border-collapse: collapse;
          border: 2px solid #1e40af;
          background: white;
        }

        .race-data-table th,
        .race-data-table td {
          padding: 0.5rem;
          border: 1px solid #ccc;
          text-align: left;
        }

        .race-data-table th {
          background: #1e40af;
          color: #FFD700;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .back-content {
          height: 100%;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
          background: linear-gradient(135deg, #f8f8f8 0%, #e8e8e8 100%);
        }

        .athlete-info {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.5rem;
          background: #fff;
          padding: 1rem;
          border: 2px solid #1e40af;
          border-radius: 8px;
          margin-bottom: 1rem;
        }

        .info-label {
          color: #1e40af;
          font-weight: bold;
          font-size: 0.875rem;
          text-transform: uppercase;
        }

        .info-value {
          color: #111;
          font-weight: 500;
        }

        .stats-header {
          background: #1e40af;
          color: #FFD700;
          padding: 0.75rem;
          margin: -1rem -1rem 1rem -1rem;
          border-radius: 14px 14px 0 0;
          text-align: center;
          font-size: 1.25rem;
          font-weight: bold;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          border-bottom: 3px solid #FFD700;
        }
      `}</style>

      <div className={`card-inner ${isFlipped ? 'flipped' : ''}`}>
        {/* Front of Card */}
        <Card className="card-front retro-90s-border">
          <div className="h-full relative">
            <div className="diagonal-pattern"></div>
            
            <div className="team-name-banner">
              <span className="vintage-text-90s text-sm font-black text-blue-900">
                {athlete.location}
              </span>
            </div>
            
            <div className="relative z-10 p-4 pt-24">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center space-x-2">
                  <span className="px-3 py-1 bg-yellow-400 text-blue-900 font-black rounded vintage-text-90s">
                    #{athlete.bibNumber}
                  </span>
                </div>
                <Trophy className="w-8 h-8 text-yellow-400" />
              </div>

              <div className="image-frame rounded-lg mb-4">
                <img
                  src={athlete.imageUrl}
                  alt={athlete.name}
                  className="w-full h-72 object-cover sepia-90s"
                />
              </div>

              <div className="stats-box-90s rounded-lg p-4 mb-4">
                <div className="text-center mb-4 pt-2">
                  <h3 className="vintage-text-90s text-2xl font-black text-yellow-400">
                    {athlete.name}
                  </h3>
                </div>

                <div className="stat-grid">
                  <div className="stat-cell">
                    <div className="text-xs font-bold text-blue-900 mb-1">FINISH TIME</div>
                    <div className="text-lg font-black text-blue-900">{athlete.time}</div>
                  </div>
                  <div className="stat-cell">
                    <div className="text-xs font-bold text-blue-900 mb-1">PACE/MILE</div>
                    <div className="text-lg font-black text-blue-900">{athlete.stats.pacePerMile}</div>
                  </div>
                  <div className="stat-cell">
                    <div className="text-xs font-bold text-blue-900 mb-1">PLACE</div>
                    <div className="text-lg font-black text-blue-900">{athlete.placement}</div>
                  </div>
                </div>
              </div>

              <Button 
                onClick={toggleFlip}
                className="w-full bg-blue-900 hover:bg-blue-800 text-yellow-400 vintage-text-90s"
              >
                View Career Stats
              </Button>
            </div>
          </div>
        </Card>

        {/* Back of Card */}
        <Card className="card-back retro-90s-border">
          <div className="back-content">
            <div className="stats-header">
              Athlete Profile
            </div>

            <div className="athlete-info">
              <div>
                <div className="info-label">Team</div>
                <div className="info-value">Norwell</div>
              </div>
              <div>
                <div className="info-label">Location</div>
                <div className="info-value">Norwell, MA</div>
              </div>
              <div>
                <div className="info-label">Birth Year</div>
                <div className="info-value">2006</div>
              </div>
              <div>
                <div className="info-label">Division</div>
                <div className="info-value">{athlete.division || 'Varsity'}</div>
              </div>
            </div>

            <div className="stats-box-90s rounded-lg overflow-hidden">
              <div className="p-4">
                <h4 className="vintage-text-90s text-lg font-black text-blue-900 mb-2">
                  Current Season Stats
                </h4>
                <table className="race-data-table mb-4">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Performance</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="font-bold">Personal Best</td>
                      <td>{athlete.stats.prevPR}</td>
                    </tr>
                    <tr>
                      <td className="font-bold">Avg Heart Rate</td>
                      <td>{athlete.stats.avgHeartRate}</td>
                    </tr>
                    <tr>
                      <td className="font-bold">Total Elevation</td>
                      <td>{athlete.stats.elevation}</td>
                    </tr>
                  </tbody>
                </table>

                <h4 className="vintage-text-90s text-lg font-black text-blue-900 mb-2">
                  Split Times
                </h4>
                <table className="race-data-table">
                  <thead>
                    <tr>
                      <th>Split</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {athlete.stats.splits.map((split, index) => (
                      <tr key={index}>
                        <td className="font-bold">Mile {index + 1}</td>
                        <td>{split}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <Button 
              onClick={toggleFlip}
              className="w-full bg-blue-900 hover:bg-blue-800 text-yellow-400 vintage-text-90s"
            >
              Back to Front
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default RetroCard;