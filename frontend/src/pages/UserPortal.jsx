import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Camera } from 'lucide-react';

const MosaicSlideshow = () => {
  const navigate = useNavigate();
  const [currentIndices, setCurrentIndices] = useState(Array(8).fill(0));
  
  // Define filter styles
  const imageFilter = {
    duotone: "grayscale(100%) sepia(20%) brightness(90%)",
    darkContrast: "contrast(120%) brightness(80%) grayscale(50%)",
    vintage: "sepia(30%) brightness(90%) contrast(110%)",
    dramatic: "grayscale(100%) contrast(150%) brightness(70%)",
    moody: "grayscale(80%) brightness(85%) sepia(20%) contrast(110%)",
    bw: "grayscale(100%) brightness(100%)  contrast(100%)",
    redHighlight: "grayscale(100%) contrast(120%) brightness(90%) hue-rotate(0deg)",
    greenHighlight: "grayscale(100%) contrast(120%) brightness(90%) hue-rotate(120deg)",
    blueHighlight: "grayscale(100%) contrast(120%) brightness(90%) hue-rotate(240deg)",
  };

  const selectedFilter = imageFilter.bw; // Choose your preferred filter

  const images = [
    ['/images/25.jpg', '/images/2.jpg', '/images/28.jpg'],
    ['/images/26.jpg', '/images/21.jpg', '/images/19.jpg'], // left bottom
    ['/images/24.jpg', '/images/8.jpg', '/images/23.jpg'],
    ['/images/10.jpg', '/images/20.jpg', '/images/1.jpg'],
    ['/images/30.jpg', '/images/14.jpg', '/images/27.jpg'],
    ['/images/16.jpg', '/images/1.jpg', '/images/18.jpg'],
    ['/images/19.jpg', '/images/24.jpg', '/images/3.jpg'],
    ['/images/25.jpg', '/images/22.jpg', '/images/20.jpg']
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

  const panels = [
    // Left column
    { gridArea: '1 / 1 / 3 / 4', className: 'h-[300px]' },   
    { gridArea: '3 / 1 / 5 / 4', className: 'h-[300px]' },   
    
    // Center column
    { gridArea: '1 / 4 / 5 / 7', className: 'h-[600px]' },   
    
    // Right column (modified grid areas)
    { gridArea: '1 / 7 / 3 / 10', className: 'h-[250px]' },  // Top right - 2 rows
    { gridArea: '3 / 7 / 4 / 10', className: 'h-[250px]' },  // Middle right - 1 row
    { gridArea: '4 / 7 / 5 / 8', className: 'h-[175px]' },   
    { gridArea: '4 / 8 / 5 / 9', className: 'h-[175px]' },   
    { gridArea: '4 / 9 / 5 / 10', className: 'h-[175px]' }   
  ];

  return (
    <div className="relative flex-1 flex flex-col">
      {/* Top white margin */}
      <div className="h-2 bg-white" />
      
      <div className="relative h-[calc(100vh-160px)] flex flex-col items-center justify-center bg-[#E1E1E1]">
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
        
        {/* Centered Button */}
        <button
          onClick={() => navigate('/search')}
          className="relative z-20 group flex flex-col items-center gap-3 px-6 py-6 
                     bg-[#E73725] text-white 
                     hover:bg-[#E73725]/90 transition-all duration-300
                     font-bold text-2xl tracking-wider
                     border-2 border-white 
                     hover:scale-105 hover:shadow-2xl hover:shadow-[#E73725]/25"
        >
          <span className="flex items-center gap-3">
            <Camera className="w-7 h-7 group-hover:scale-110 transition-transform" />
            SEARCH YOUR NAME 
          </span>
          <span className="text-base font-normal opacity-80">TO FIND YOUR PHOTOS</span>
        </button>
      </div>

      {/* Bottom white margin */}
      <div className="h-2 bg-white" />
    </div>
  );
};

const UserPortal = () => {
  return (
    <div className="min-h-screen bg-[#010000]">
      <div className="h-20 bg-[#010000]">
        <Header className="relative" />
      </div>
      <MosaicSlideshow />
      <div className="h-20 bg-[#010000]" />
    </div>
  );
};

export default UserPortal;