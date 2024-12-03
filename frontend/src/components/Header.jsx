import React, { useContext, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, User, Loader2 } from 'lucide-react';
import { AuthContext } from './auth/AuthComponents';
import { auth } from '../../firebase';
import { 
  sendPasswordResetEmail, 
  EmailAuthProvider, 
  reauthenticateWithCredential 
} from 'firebase/auth';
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
import { Input } from '@/components/ui/input';

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  const { user, logOut, deleteAccount } = useContext(AuthContext);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    try {
      await logOut();
      setShowLogoutDialog(false);
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleDeleteAccount = async () => {
    setError('');
    setLoading(true);
    
    try {
      if (!password) {
        setError('Please enter your password');
        return;
      }

      // Create credentials and reauthenticate
      const credential = EmailAuthProvider.credential(
        user.email,
        password
      );

      try {
        await reauthenticateWithCredential(auth.currentUser, credential);
      } catch (error) {
        if (error.code === 'auth/wrong-password') {
          setError('Incorrect password. Please try again.');
        } else {
          setError('Authentication failed. Please try again.');
          console.error('Reauthentication error:', error);
        }
        return;
      }
      
      // After successful reauthentication, delete account
      try {
        await deleteAccount(); // Call the deleteAccount function from AuthContext
        setShowDeleteDialog(false);
        navigate('/');
      } catch (error) {
        console.error('Delete account error:', error);
        setError('Failed to delete account. Please try again later.');
        throw error;
      }
    } catch (error) {
      console.error('Delete process error:', error);
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    try {
      await sendPasswordResetEmail(auth, user.email);
      alert('Password reset email sent to your inbox!');
    } catch (error) {
      alert('Failed to send reset email. Please try again.');
    }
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
                    className="text-white hover:text-[#B91C1C] transition-colors duration-300 relative"
                  >
                    <User className="h-5 w-5" />
                    <span className="absolute -top-1 -right-1 h-3 w-3 bg-green-500 rounded-full border-2 border-gray-900" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-gray-900 border border-gray-800">
                  <DropdownMenuItem className="text-sm text-gray-300 cursor-default border-b border-gray-600 pb-2 mb-1">
                    {user.email}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer hover:text-blue-300 focus:text-blue-300 focus:bg-gray-800"
                    onClick={handleResetPassword}
                  >
                    Reset Password
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer hover:text-red-300 focus:text-red-300 focus:bg-gray-800"
                    onClick={() => {
                      setShowDeleteDialog(true);
                      setError('');
                      setPassword('');
                    }}
                  >
                    Delete Account
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-red-400 cursor-pointer hover:text-red-300 focus:text-red-300 focus:bg-gray-800"
                    onClick={() => setShowLogoutDialog(true)}
                  >
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Logout Dialog */}
              <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
                <AlertDialogContent className="bg-gray-900 border border-gray-800">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-white">Are you sure you want to logout?</AlertDialogTitle>
                    <AlertDialogDescription className="text-gray-400">
                      You will need to login again to access your account.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-gray-800 hover:bg-gray-700 text-white border-gray-700">
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleLogout}
                      className="bg-red-500 hover:bg-red-600 text-white"
                    >
                      Logout
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              {/* Delete Account Dialog */}
              <AlertDialog 
                open={showDeleteDialog} 
                onOpenChange={(open) => {
                  setShowDeleteDialog(open);
                  if (!open) {
                    setError('');
                    setPassword('');
                    setLoading(false);
                  }
                }}
              >
                <AlertDialogContent className="bg-gray-900 border border-gray-800">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-white">Are you sure you want to delete your account?</AlertDialogTitle>
                    <AlertDialogDescription className="text-gray-400">
                      This action cannot be undone. All your data will be permanently removed.
                      Please enter your password to confirm deletion.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className="my-4">
                    <Input
                      type="password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-gray-800 border-gray-700 text-white"
                    />
                  </div>
                  {error && (
                    <div className="text-red-500 text-sm mb-4">{error}</div>
                  )}
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-gray-800 hover:bg-gray-700 text-white border-gray-700">
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      className="bg-red-500 hover:bg-red-600 text-white"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Deleting...
                        </>
                      ) : (
                        'Delete Account'
                      )}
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