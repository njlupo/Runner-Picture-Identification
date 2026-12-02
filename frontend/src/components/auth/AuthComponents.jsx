import React, { useState, useEffect } from 'react';
import { auth, db } from '../../../firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  deleteUser
} from 'firebase/auth';
import { doc, setDoc, getDoc, deleteDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, X, Mail, CheckCircle } from 'lucide-react';
import { Navigate } from 'react-router-dom';

export const AuthContext = React.createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (user) {
          let isAdmin = false;
          try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            isAdmin = userDoc.data()?.isAdmin || false;
          } catch (err) {
            console.error('Failed to load user profile:', err);
          }
          setUser({ ...user, isAdmin });
        } else {
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const logOut = () => signOut(auth);

  const deleteAccount = async () => {
    if (!user) return;
    
    try {
      const userRef = doc(db, 'users', user.uid);
      await deleteDoc(userRef);
      
      const currentUser = auth.currentUser;
      if (currentUser) {
        await deleteUser(currentUser);
      } else {
        throw new Error('No authenticated user found');
      }
      
      await signOut(auth);
    } catch (error) {
      console.error('Error deleting account:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, logOut, deleteAccount }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const AuthModal = ({ onClose }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetPasswordSent, setResetPasswordSent] = useState(false);
  const [showEmailConfirmation, setShowEmailConfirmation] = useState(false);
  const [registrationData, setRegistrationData] = useState(null);

  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    setError('');
    setLoading(true);

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          isAdmin: false,
          createdAt: new Date().toISOString()
        });
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegistrationSubmit = async (confirmEmail = false) => {
    setError('');
    setLoading(true);

    try {
      if (confirmEmail) {
        const { user } = await createUserWithEmailAndPassword(
          auth, 
          registrationData.email, 
          registrationData.password
        );
        
        await setDoc(doc(db, 'users', user.uid), {
          email: user.email,
          isAdmin: false,
          createdAt: new Date().toISOString()
        });
        
        onClose();
      } else {
        // We'll show the confirmation screen without checking the email
        // Firebase Auth will handle the duplicate email check during account creation

        setRegistrationData({ email, password });
        setShowEmailConfirmation(true);
      }
    } catch (err) {
      console.error('Auth error:', err);
      if (err.code === 'auth/email-already-in-use') {
        setError('An account with this email already exists');
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
        onClose();
      } else {
        await handleRegistrationSubmit();
      }
    } catch (err) {
      console.error('Auth error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError('Please enter your email address');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setResetPasswordSent(true);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToRegistration = () => {
    setShowEmailConfirmation(false);
    setRegistrationData(null);
    setError('');
  };

  if (showEmailConfirmation) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <Card className="w-full max-w-md bg-gray-900 border-gray-800 relative">
          <Button
            onClick={onClose}
            variant="ghost"
            className="absolute right-2 top-2 text-gray-400 hover:text-white"
            size="icon"
          >
            <X className="h-4 w-4" />
          </Button>
          <CardHeader>
            <CardTitle className="text-2xl text-white flex items-center gap-2">
              <Mail className="text-blue-500" />
              Confirm Your Email
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center space-y-4">
              <p className="text-lg text-gray-300">
                Is this email address correct?
              </p>
              <p className="text-xl font-semibold text-white">
                {registrationData.email}
              </p>
            </div>
            {error && (
              <div className="text-red-500 text-sm text-center">{error}</div>
            )}
            <div className="flex flex-col gap-3">
              <Button
                onClick={() => handleRegistrationSubmit(true)}
                className="w-full bg-green-600 hover:bg-green-700"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  'Yes, create my account'
                )}
              </Button>
              <Button
                onClick={handleBackToRegistration}
                variant="ghost"
                className="w-full text-gray-400 hover:text-white"
              >
                No, let me edit it
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-md bg-gray-900 border-gray-800 relative">
        <Button
          onClick={onClose}
          variant="ghost"
          className="absolute right-2 top-2 text-gray-400 hover:text-white"
          size="icon"
        >
          <X className="h-4 w-4" />
        </Button>
        <CardHeader>
          <CardTitle className="text-2xl text-white">
            {isLogin ? 'Login' : 'Create Account'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-gray-800 border-gray-700 text-white placeholder:text-gray-500"
                required
              />
            </div>
            <div>
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-gray-800 border-gray-700 text-white placeholder:text-gray-500"
                required
              />
            </div>
            {error && (
              <div className="text-red-500 text-sm">{error}</div>
            )}
            {resetPasswordSent && (
              <div className="text-green-500 text-sm">
                Password reset link sent to your email!
              </div>
            )}
            <Button
              type="submit"
              className="w-full bg-accent hover:bg-accent/90"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : isLogin ? 'Login' : 'Create Account'}
            </Button>
            {isLogin && (
              <Button
                type="button"
                variant="ghost"
                className="w-full text-sm text-gray-400 hover:text-white"
                onClick={handleResetPassword}
                disabled={loading}
              >
                Forgot password?
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              className="w-full text-gray-400 hover:text-white"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
                setResetPasswordSent(false);
                setShowEmailConfirmation(false);
                setRegistrationData(null);
              }}
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Login'}
            </Button>
            <Button
              type="button"
              className="w-full bg-red-500 hover:bg-red-600 text-white mt-4"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                'Sign in with Google'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export const PrivateRoute = ({ children, adminRequired = false }) => {
  const { user, loading } = React.useContext(AuthContext);

  if (loading) return null;
  
  if (!user) return <Navigate to="/" />;
  if (adminRequired && !user.isAdmin) return <Navigate to="/" />;
  
  return children;
};