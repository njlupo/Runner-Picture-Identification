import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Camera } from 'lucide-react';

const MosaicSlideshow = () => {
  const navigate = useNavigate();
  const [currentIndices, setCurrentIndices] = useState(Array(8).fill(0));
  
  const imageFilter = {
    duotone: "grayscale(100%) sepia(20%) brightness(90%)",
    darkContrast: "contrast(120%) brightness(80%) grayscale(50%)",
    vintage: "sepia(30%) brightness(90%) contrast(110%)",
    dramatic: "grayscale(100%) contrast(150%) brightness(70%)",
    moody: "grayscale(80%) brightness(85%) sepia(20%) contrast(110%)",
    bw: "grayscale(100%) brightness(100%) contrast(100%)",
    redHighlight: "grayscale(100%) contrast(120%) brightness(90%) hue-rotate(0deg)",
    greenHighlight: "grayscale(100%) contrast(120%) brightness(90%) hue-rotate(120deg)",
    blueHighlight: "grayscale(100%) contrast(120%) brightness(90%) hue-rotate(240deg)",
  };

  const selectedFilter = imageFilter.bw;

  const images = [
    ['/images/25.jpg', '/images/2.jpg', '/images/28.jpg'],
    ['/images/26.jpg', '/images/21.jpg', '/images/19.jpg'],
    ['/images/24.jpg', '/images/8.jpg', '/images/23.jpg'],
    ['/images/10.jpg', '/images/20.jpg', '/images/1.jpg'],
    ['/images/30.jpg', '/images/14.jpg', '/images/27.jpg'],
    ['/images/16.jpg', '/images/1.jpg', '/images/18.jpg'],
    ['/images/19.jpg', '/images/24.jpg', '/images/3.jpg'],
    ['/images/25.jpg', '/images/22.jpg', '/images/20.jpg']
  ];

  const panels = [
    { gridArea: '1 / 1 / 3 / 4', className: 'h-[300px]' },
    { gridArea: '3 / 1 / 5 / 4', className: 'h-[300px]' },
    { gridArea: '1 / 4 / 5 / 7', className: 'h-[600px]' },
    { gridArea: '1 / 7 / 3 / 10', className: 'h-[250px]' },
    { gridArea: '3 / 7 / 4 / 10', className: 'h-[250px]' },
    { gridArea: '4 / 7 / 5 / 8', className: 'h-[175px]' },
    { gridArea: '4 / 8 / 5 / 9', className: 'h-[175px]' },
    { gridArea: '4 / 9 / 5 / 10', className: 'h-[175px]' }
  ];

  useEffect(() => {
    const intervals = panels.map((_, index) => {
      return setInterval(() => {
        setCurrentIndices(prevIndices => {
          const newIndices = [...prevIndices];
          newIndices[index] = (newIndices[index] + 1) % images[index].length;
          return newIndices;
        });
      }, 8000 + (index * 1000));
    });
    
    return () => intervals.forEach(clearInterval);
  }, []);

  return (
    <div className="relative flex-1 flex flex-col">
      <div className="h-0.5 bg-white shadow-[0px_0px_6px_1px_rgba(255,255,255,0.3)]" />
      
      <div className="relative h-[calc(100vh-160px)] flex flex-col items-center justify-center bg-[#E1E1E1]">
        {/* Photos Grid */}
        <div className="absolute inset-0 grid grid-cols-9 grid-rows-4 gap-0">
          {panels.map((panel, index) => (
            <div
              key={index}
              className="relative overflow-hidden bg-[#010000]" 
              style={{ gridArea: panel.gridArea }}
            >
              <div 
                className="absolute inset-0 transform transition-transform duration-1000 ease-out"
                style={{
                  transform: `translateY(-${currentIndices[index] * 100}%)`
                }}
              >
                {images[index].map((img, imgIndex) => (
                  <div
                    key={imgIndex}
                    className="absolute inset-0 w-full h-full border border-white"
                    style={{ top: `${imgIndex * 100}%` }}
                  >
                    <img
                      src={img}
                      alt={`Panel ${index + 1}`}
                      className="w-full h-full object-cover"
                      style={{ 
                        filter: selectedFilter,
                        transition: 'filter 0.3s ease-out'
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Button Container with fixed positioning */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative z-50">
            <button
              onClick={() => navigate('/search')}
              className="pointer-events-auto relative flex flex-col items-center gap-3 px-7 py-7
                       text-white rounded-lg group
                       transition-all duration-300
                       font-bold text-2xl tracking-wider border-2 border-white
                       hover:scale-110 hover:shadow-lg hover:shadow-[#B91C1C]/40
                       active:scale-100 active:shadow-xl active:shadow-[#B91C1C]/60
                       [transform-style:preserve-3d]"
            >
              {/* Solid background to prevent any transparency */}
              <div className="absolute inset-0 rounded-lg bg-[#010000]" />
              
              {/* Gradient background that stays within bounds */}
              <div className="absolute inset-0 rounded-lg bg-[#B91C1C] transition-all duration-300 
                           group-hover:bg-gradient-to-r group-hover:from-[#B91C1C] group-hover:to-[#DC2626]" />
              
              {/* Shimmer effect container */}
              <div className="absolute inset-0 overflow-hidden rounded-lg">
                <div className="absolute inset-0 w-[200%] -skew-x-12 
                             bg-gradient-to-r from-transparent via-white/20 to-transparent
                             animate-[smoothShimmer_3s_ease-in-out_infinite]" />
              </div>
              
              {/* Content */}
              <span className="relative z-10 flex items-center gap-4">
                <Camera className="w-10 h-10 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300" />
                SEARCH YOUR NAME
              </span>
              <span className="relative z-10 text-lg font-normal opacity-90">TO FIND YOUR PHOTOS</span>
            </button>
          </div>
        </div>
      </div>

      <div className="h-0.5 bg-white shadow-[0px_0px_6px_1px_rgba(255,255,255,0.3)]" />
    </div>
  );
};

const UserPortal = () => {
  return (
    <div className="min-h-screen bg-[#020619]">
      <div className="h-20 bg-[[#020619]">
        <Header className="relative" />
      </div>
      <MosaicSlideshow />
      <div className="h-20 bg-gradient-to-t from-[#03040b] to-[#0e1830] border-t-2 border-white" />
    </div>
  );
};

export default UserPortal;