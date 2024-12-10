import React, { useState, useContext, useEffect } from 'react';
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
import { X, Info, Loader2, CheckCircle2 } from 'lucide-react';

// Square Payment Form Component
const SquarePaymentForm = ({ onSuccess, onError, athleteId }) => {
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [payments, setPayments] = useState(null);

  useEffect(() => {
    // Initialize Square
    const initializeSquare = async () => {
      if (!window.Square) {
        throw new Error('Square.js failed to load');
      }

      try {
        const payments = window.Square.payments(process.env.NEXT_PUBLIC_SQUARE_APP_ID, process.env.NEXT_PUBLIC_SQUARE_LOCATION_ID);
        const card = await payments.card();
        await card.attach('#card-container');
        
        setCard(card);
        setPayments(payments);
      } catch (e) {
        console.error('Failed to initialize Square:', e);
        onError('Failed to load payment system');
      }
    };

    initializeSquare();

    // Cleanup
    return () => {
      if (card) {
        card.destroy();
      }
    };
  }, []);

  const handlePayment = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      // Get a payment token
      const result = await card.tokenize();
      if (result.status === 'OK') {
        // Send payment token to server
        const response = await fetch('/api/process-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sourceId: result.token,
            athleteId,
            amount: 1000, // $10.00
          }),
        });

        const data = await response.json();
        
        if (data.success) {
          onSuccess(data.paymentId);
        } else {
          onError(data.error || 'Payment failed');
        }
      } else {
        onError('Failed to process payment method');
      }
    } catch (e) {
      console.error('Payment error:', e);
      onError('Payment failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Card Info Section */}
      <div className="bg-gray-800/50 p-4 rounded-lg">
        <h3 className="font-semibold text-lg mb-2 text-[#B91C1C]">
          Payment Details
        </h3>
        <div id="card-container" className="min-h-[100px] bg-gray-800 rounded-lg p-4">
          {/* Square's Card form will be injected here */}
        </div>
      </div>

      {/* Payment Summary */}
      <div className="bg-gray-800/50 p-4 rounded-lg">
        <h3 className="font-semibold text-lg mb-2 text-[#B91C1C]">
          Summary
        </h3>
        <div className="space-y-2 text-gray-300">
          <div className="flex justify-between">
            <span>Season Pass</span>
            <span>$10.00</span>
          </div>
          <div className="border-t border-gray-700 pt-2 mt-2">
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>$10.00</span>
            </div>
          </div>
        </div>
      </div>
      
      <Button
        onClick={handlePayment}
        disabled={!card || loading}
        className="w-full bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white font-semibold py-6"
      >
        {loading ? (
          <div className="flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
            <span>Processing Payment...</span>
          </div>
        ) : (
          'Complete Purchase'
        )}
      </Button>
    </div>
  );
};

// Main Subscription Dialog Component
const SubscriptionDialog = ({ isOpen, onClose, athleteName, athleteId }) => {
  const [currentStep, setCurrentStep] = useState('initial'); // 'initial', 'auth', 'payment', 'success'
  const { user } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);

  const handleInitialClick = () => {
    if (!user) {
      setCurrentStep('auth');
    } else {
      setCurrentStep('payment');
    }
  };

  const handleAuthClose = () => {
    if (user) {
      setCurrentStep('payment');
    } else {
      setCurrentStep('initial');
    }
  };

  const handlePaymentSuccess = async (paymentId) => {
    setLoading(true);
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      
      await setDoc(doc(db, 'users', user.uid), {
        ...userDoc.data(),
        registeredAthlete: athleteId,
        subscriptionActive: true,
        subscriptionStartDate: new Date().toISOString(),
        paymentId: paymentId
      });

      setCurrentStep('success');
    } catch (error) {
      console.error('Error updating user document:', error);
      alert('Payment successful but failed to update subscription status. Please contact support.');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentError = (errorMessage) => {
    alert(errorMessage);
  };

  const handleClose = () => {
    setCurrentStep('initial');
    onClose();
  };

  // Initial subscription information dialog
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
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <h3 className="font-semibold text-lg mb-2 text-[#B91C1C]">
                Season Pass Features
              </h3>
              <ul className="space-y-3 text-gray-300">
                <li className="flex items-start">
                  <div className="mr-2 mt-1 flex-shrink-0">•</div>
                  <span>Unlimited access to all your photos for the entire season</span>
                </li>
                <li className="flex items-start">
                  <div className="mr-2 mt-1 flex-shrink-0">•</div>
                  <span>Automatic email delivery of your photos after every race</span>
                </li>
                <li className="flex items-start">
                  <div className="mr-2 mt-1 flex-shrink-0">•</div>
                  <span>High-resolution downloads</span>
                </li>
              </ul>
            </div>
            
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

  // Authentication dialog
  if (currentStep === 'auth') {
    return <AuthModal onClose={handleAuthClose} />;
  }

  // Payment form dialog
  if (currentStep === 'payment') {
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
              Complete Your Purchase
            </DialogTitle>
            <DialogDescription className="text-center text-gray-400">
              Subscribing for {athleteName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <SquarePaymentForm
              onSuccess={handlePaymentSuccess}
              onError={handlePaymentError}
              athleteId={athleteId}
            />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Success dialog
  if (currentStep === 'success') {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="bg-gray-900 border-gray-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-center">
              Purchase Successful!
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex flex-col items-center justify-center space-y-4">
              <CheckCircle2 className="w-16 h-16 text-green-500" />
              <p className="text-center text-gray-300">
                Thank you for subscribing! You now have access to all photos for the season.
              </p>
            </div>
            <Button
              onClick={handleClose}
              className="w-full bg-[#B91C1C] hover:bg-[#B91C1C]/90 text-white font-semibold py-6"
            >
              Start Viewing Photos
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return null;
};

export default SubscriptionDialog;