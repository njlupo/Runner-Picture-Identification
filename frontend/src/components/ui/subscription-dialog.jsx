import React, { useState, useContext } from 'react';
import { AuthContext } from '../auth/AuthComponents';
import { AuthModal } from '../auth/AuthComponents';
import { db } from '../../../firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { X, Info, Loader2 } from 'lucide-react';

const SubscriptionDialog = ({ isOpen, onClose, athleteName, athleteId }) => {
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState('initial'); // 'initial', 'auth', 'confirm'
  const { user } = useContext(AuthContext);

  const handleInitialClick = () => {
    if (!user) {
      setCurrentStep('auth');
    } else {
      setCurrentStep('confirm');
    }
  };

  const handleAuthClose = () => {
    if (user) {
      setCurrentStep('confirm');
    } else {
      setCurrentStep('initial');
    }
  };

  const handleSubscribe = async () => {
    setLoading(true);
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      
      await setDoc(doc(db, 'users', user.uid), {
        ...userDoc.data(),
        registeredAthlete: athleteId
      });
  
      alert('Successfully registered!');
      handleClose();
    } catch (error) {
      console.error('Detailed error:', error);
      alert('Failed to register. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setCurrentStep('initial');
    onClose();
  };

  // Initial subscription button dialog
  if (currentStep === 'initial') {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="bg-gray-900 border-gray-800 text-white max-w-md">
          <DialogHeader>
            <button 
              onClick={handleClose}
              className="absolute left-4 top-4 p-1 hover:bg-gray-800 rounded-full"
            >
              <X className="h-4 w-4 text-gray-400" />
            </button>
            <DialogTitle className="text-xl font-bold text-center">
              Subscribe to Season Pass
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <DialogDescription className="text-gray-300 text-center">
              Get unlimited access to all your photos for the entire season
            </DialogDescription>
            <div className="space-y-4">
              <Button
                onClick={handleInitialClick}
                className="w-full bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white font-semibold py-6"
              >
                Subscribe for $10/season
              </Button>
              <Button
                onClick={handleClose}
                variant="outline"
                className="w-full border-gray-700 text-gray-300 hover:bg-gray-800"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Authentication modal
  if (currentStep === 'auth') {
    return <AuthModal onClose={handleAuthClose} />;
  }

  // Confirmation dialog
  if (currentStep === 'confirm') {
    return (
      <Dialog open={true} onOpenChange={handleClose}>
        <DialogContent className="bg-gray-900 border-gray-800 text-white max-w-md">
          <DialogHeader>
            <button 
              onClick={handleClose}
              className="absolute left-4 top-4 p-1 hover:bg-gray-800 rounded-full"
            >
              <X className="h-4 w-4 text-gray-400" />
            </button>
            <DialogTitle className="text-xl font-bold text-center">
              Confirm Your Identity
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <DialogDescription className="text-gray-300 text-center">
              Are you {athleteName}? 
            </DialogDescription>
            <div className="space-y-4">
              <Button
                onClick={handleSubscribe}
                disabled={loading}
                className="w-full bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white font-semibold py-6"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Yes, Register as Athlete'
                )}
              </Button>
              <Button
                onClick={handleClose}
                variant="outline"
                className="w-full border-gray-700 text-gray-300 hover:bg-gray-800"
              >
                No, I'm Someone Else
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return null;
};

export default SubscriptionDialog;