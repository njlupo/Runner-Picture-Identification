import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Camera } from 'lucide-react';

const MosaicSlideshow = () => {
  const navigate = useNavigate();
  const [currentIndices, setCurrentIndices] = useState(Array(8).fill(0));
  const [isLoading, setIsLoading] = useState(true);
  
  const imageFilter = {
    bw: "grayscale(100%) brightness(100%) contrast(100%)",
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

  // Responsive panel layouts
  const desktopPanels = [
    { gridArea: '1 / 1 / 3 / 4', className: 'h-[300px] md:h-[400px]' },
    { gridArea: '3 / 1 / 5 / 4', className: 'h-[300px] md:h-[400px]' },
    { gridArea: '1 / 4 / 5 / 7', className: 'h-[600px] md:h-[800px]' },
    { gridArea: '1 / 7 / 3 / 10', className: 'h-[250px] md:h-[350px]' },
    { gridArea: '3 / 7 / 4 / 10', className: 'h-[250px] md:h-[350px]' },
    { gridArea: '4 / 7 / 5 / 8', className: 'h-[175px] md:h-[100px]' },
    { gridArea: '4 / 8 / 5 / 9', className: 'h-[175px] md:h-[100px]' },
    { gridArea: '4 / 9 / 5 / 10', className: 'h-[175px] md:h-[100px]' }
  ];

  const mobilePanels = [
    { gridArea: '1 / 1 / 2 / 3', className: 'h-48' },
    { gridArea: '1 / 3 / 2 / 5', className: 'h-48' },
    { gridArea: '2 / 1 / 4 / 5', className: 'h-64' },
    { gridArea: '4 / 1 / 5 / 3', className: 'h-48' },
    { gridArea: '4 / 3 / 5 / 5', className: 'h-48' },
    { gridArea: '5 / 1 / 6 / 2', className: 'h-32' },
    { gridArea: '5 / 2 / 6 / 3', className: 'h-32' },
    { gridArea: '5 / 3 / 6 / 5', className: 'h-32' }
  ];

  useEffect(() => {
    const loadImages = async () => {
      try {
        await Promise.all(
          images.flat().map(src => {
            return new Promise((resolve, reject) => {
              const img = new Image();
              img.onload = resolve;
              img.onerror = reject;
              img.src = src;
            });
          })
        );
        setIsLoading(false);
      } catch (error) {
        console.error('Error loading images:', error);
        setIsLoading(false);
      }
    };

    loadImages();

    const intervals = images.map((_, index) => {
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
      <div className="h-0.5 bg-white/80 shadow-md" />
      
      <div className="relative min-h-[500px] md:h-[calc(100vh-160px)] flex flex-col items-center justify-center bg-gray-100">
        {/* Loading State */}
        {isLoading && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-gray-900/80">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-white border-t-transparent" />
          </div>
        )}

        {/* Photos Grid - Desktop */}
        <div className="hidden md:grid absolute inset-0 grid-cols-9 grid-rows-4 gap-1">
          {desktopPanels.map((panel, index) => (
            <div
              key={index}
              className="relative overflow-hidden bg-gray-900" 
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
                    className="absolute inset-0 w-full h-full"
                    style={{ top: `${imgIndex * 100}%` }}
                  >
                    <img
                      src={img}
                      alt={`Gallery image ${index + 1}`}
                      className="w-full h-full object-cover transition-opacity duration-300"
                      style={{ filter: selectedFilter }}
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Photos Grid - Mobile */}
        <div className="md:hidden absolute inset-0 grid grid-cols-4 gap-1 p-1">
          {mobilePanels.map((panel, index) => (
            <div
              key={index}
              className="relative overflow-hidden bg-gray-900" 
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
                    className="absolute inset-0 w-full h-full"
                    style={{ top: `${imgIndex * 100}%` }}
                  >
                    <img
                      src={img}
                      alt={`Gallery image ${index + 1}`}
                      className="w-full h-full object-cover transition-opacity duration-300"
                      style={{ filter: selectedFilter }}
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Search Button */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <button
            onClick={() => navigate('/search')}
            className="pointer-events-auto relative flex flex-col items-center gap-2 px-6 py-5 md:px-7 md:py-7
                     text-white rounded-lg group
                     transition-all duration-300
                     font-bold text-lg md:text-2xl tracking-wider border-2 border-white
                     hover:scale-105 active:scale-100
                     hover:shadow-lg hover:shadow-red-700/40
                     active:shadow-xl active:shadow-red-700/60
                     focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-red-700"
            aria-label="Search your name to find your photos"
          >
            <div className="absolute inset-0 rounded-lg bg-gray-900" />
            <div className="absolute inset-0 rounded-lg bg-red-700 transition-all duration-300 
                         group-hover:bg-gradient-to-r group-hover:from-red-700 group-hover:to-red-600" />
            
            <div className="absolute inset-0 overflow-hidden rounded-lg">
              <div className="absolute inset-0 w-[200%] -skew-x-12 
                           bg-gradient-to-r from-transparent via-white/20 to-transparent
                           animate-[smoothShimmer_3s_ease-in-out_infinite]" />
            </div>
            
            <span className="relative z-10 flex items-center gap-3 md:gap-4">
              <Camera className="w-8 h-6 md:w-10 md:h-8 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300" />
              <span className="whitespace-nowrap">SEARCH YOUR NAME</span>
            </span>
            <span className="relative z-10 text-base md:text-lg font-normal opacity-90">TO FIND YOUR PHOTOS</span>
          </button>
        </div>
      </div>

      <div className="h-0.5 bg-white/80 shadow-md" />
    </div>
  );
};

const UserPortal = () => {
  return (
    <div className="min-h-screen bg-gray-900">
      <div className="h-16 md:h-20 bg-gray-900">
        <Header className="relative" />
      </div>
      <MosaicSlideshow />
      <div className="h-16 md:h-20 bg-gray-900" />
    </div>
  );
};

export default UserPortal;