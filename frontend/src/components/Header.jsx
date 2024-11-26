import React, { useContext, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { ArrowLeft, User } from 'lucide-react';
import { AuthContext } from './auth/AuthComponents';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  const { user, logOut } = useContext(AuthContext);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  const handleLogout = async () => {
    await logOut();
    setShowLogoutDialog(false);
  };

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

        {/* User Menu */}
        <div className="w-20 flex justify-end">
          {user && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-white hover:text-[#B91C1C] transition-colors duration-300"
                  >
                    <User className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem className="text-sm text-gray-300 cursor-default border-b border-gray-600 pb-2 mb-1">
                    {user.email}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-red-400 cursor-pointer hover:text-red-300"
                    onClick={() => setShowLogoutDialog(true)}
                  >
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to logout?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You will need to login again to access your account.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleLogout}
                      className="bg-red-500 hover:bg-red-600"
                    >
                      Logout
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;