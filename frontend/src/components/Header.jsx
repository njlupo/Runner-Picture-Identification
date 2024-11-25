import React, { useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { ArrowLeft, LogOut } from 'lucide-react';
import { AuthContext } from './auth/AuthComponents';

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  const { user, logOut } = useContext(AuthContext);

  return (
    <header className="bg-gradient-to-t from-[#000000] to-[#112049] border-y-2 border-white">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Back Button */}
        <div className="w-20">
          {!isHomePage && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="text-white hover:text-[#B91C1C] transition-colors duration-300"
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
              className="font-black text-4xl tracking-tight text-white group-hover:text-[#B91C1C] transition-colors duration-300"
              style={{
                fontFamily: '"Inter", sans-serif',
                letterSpacing: '-0.05em',
              }}
            >
              RACEDAY<span className="text-[#B91C1C]">PHOTO</span>
            </span>
            <div className="absolute -bottom-1 left-0 w-full h-0.5 bg-white transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
          </Button>
        </div>

        {/* Auth Section */}
        <div className="w-20 flex justify-end">
          {user && (
            <Button
              onClick={logOut}
              variant="ghost"
              className="text-white hover:text-[#B91C1C] transition-colors duration-300 flex items-center gap-2"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;