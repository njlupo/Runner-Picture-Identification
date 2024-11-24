import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { ArrowLeft } from 'lucide-react';

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  return (
    <header className="bg-gradient-to-t from-black to-gray-900 border-y-2 border-white">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Back Button */}
        <div className="w-20">
          {!isHomePage && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="text-white hover:text-[#E73725] transition-colors duration-300"
            >
              <ArrowLeft className="h-6 w-6" />
            </Button>
          )}
        </div>

        {/* Logo */}
        <div className="flex-1 flex justify-center items-center gap-2">
          <Button
            variant="ghost"
            className="hover:bg-transparent relative group"
            onClick={() => navigate('/')}
          >
            <span
              className="font-black text-4xl tracking-tight text-white group-hover:text-[#E73725] transition-colors duration-300"
              style={{
                fontFamily: '"Inter", sans-serif',
                letterSpacing: '-0.05em',
              }}
            >
              RACEDAY<span className="text-[#E73725]">PHOTO</span>
            </span>
            <div className="absolute -bottom-1 left-0 w-full h-0.5 bg-white transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
          </Button>
        </div>

        {/* Maintain symmetry with an empty div */}
        <div className="w-20" />
      </div>
    </header>
  );
};

const UserPortal = () => {
  return (
    <div className="min-h-screen bg-[#010000]">
      <Header />
      <div className="h-[calc(100vh-80px)] flex flex-col">
        {/* White decorative lines */}
        <div className="w-full h-0.5 bg-white opacity-50" />
        
        <MosaicSlideshow />
        
        {/* White decorative lines */}
        <div className="w-full h-0.5 bg-white opacity-50" />
      </div>
    </div>
  );
};

const MosaicSlideshow = () => {
  // ... previous MosaicSlideshow code ...

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center bg-[#E1E1E1]">
      <div className="absolute inset-0 grid grid-cols-9 grid-rows-4">
        {/* ... previous grid code ... */}
      </div>
      
      {/* Updated Button with more contrast */}
      <button
        onClick={() => navigate('/search')}
        className="relative z-20 group flex flex-col items-center gap-3 px-12 py-6 
                   bg-[#E73725] text-white 
                   hover:bg-[#E73725]/90 transition-all duration-300
                   font-black text-3xl tracking-wider
                   border-4 border-white 
                   hover:scale-105 hover:shadow-2xl hover:shadow-[#E73725]/25"
      >
        <span className="flex items-center gap-3">
          <Camera className="w-8 h-8 group-hover:scale-110 transition-transform" 
                 strokeWidth={3} />
          FIND YOUR PHOTOS
        </span>
        <span className="text-base font-normal opacity-90 bg-white text-[#010000] px-4 py-1">
          Click to search our database
        </span>
      </button>
    </div>
  );
};

export default Header;
