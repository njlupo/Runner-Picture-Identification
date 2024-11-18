import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { ArrowLeft } from 'lucide-react';

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  return (
    <header className="bg-gray-900/50 backdrop-blur-sm border-b border-gray-800">
      <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
        {!isHomePage && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="text-gray-400 hover:text-white hover:bg-gray-800/50"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
        )}
        
        <div className={`flex-1 flex justify-center ${isHomePage ? '' : 'ml-[-40px]'}`}>
          <Button
            variant="ghost"
            className="text-accent hover:text-accent/90 hover:bg-transparent"
            onClick={() => navigate('/')}
          >
            <span className="font-bold text-2xl">Race Photo Finder</span>
          </Button>
        </div>
        
        {!isHomePage && <div className="w-10" />}
      </div>
    </header>
  );
};

export default Header;