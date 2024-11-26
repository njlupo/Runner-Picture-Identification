import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext, AuthModal } from '../components/auth/AuthComponents';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { UserCircle, Shield, Camera, LogIn } from 'lucide-react';

const HomePage = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const features = [
    {
      icon: <Camera className="w-12 h-12 text-accent" />,
      title: "Professional Race Photography",
      description: "High-quality photos captured by experienced photographers at every event"
    },
    {
      icon: <UserCircle className="w-12 h-12 text-accent" />,
      title: "Athlete-Centric Search",
      description: "Easily find your photos using our advanced search system"
    },
    {
      icon: <Shield className="w-12 h-12 text-accent" />,
      title: "Secure Platform",
      description: "Your photos are safe and accessible only to authorized users"
    }
  ];

  return (
    <div className="min-h-screen bg-gray-950/50">
      <Header />
      
    
      <div className="relative h-[600px]">
        {/* Background Image */}
        <div className="absolute inset-0 bg-[url('/images/track.jpg')] bg-cover bg-center" style={{ backgroundPosition: '50% 30%' }} />
        
        {/* Enhanced Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-gray-900/95 via-gray-900/70 to-transparent" />
        
        <div className="relative z-20 h-full max-w-7xl mx-auto px-4 flex items-center">
          <div className="max-w-2xl">
            <h1 className="text-5xl font-bold text-white mb-6 tracking-tight">
              Capture Your Racing Moments
            </h1>
            <p className="text-xl text-gray-200 mb-8 leading-relaxed">
              Professional race photography made accessible. Find and purchase high-quality photos from your latest events.
            </p>
            <div className="flex gap-4">
              <Button
                onClick={() => navigate('/user-portal')}
                className="p-8 bg-accent hover:bg-accent/90 text-gray-900 group"
              >
                <div className="flex flex-col items-center space-y-2">
                  <UserCircle className="w-7 h-7 group-hover:scale-110 transition-transform" />
                  <span className="text-l font-semibold">Find Your Photos</span>
                </div>
              </Button>
              {!user && (
                <Button
                  onClick={() => setShowAuthModal(true)}
                  variant="outline"
                  className="border-white text-white hover:bg-white/10 px-8 py-6 text-lg"
                >
                  <LogIn className="w-5 h-5 mr-2" />
                  Login
                </Button>
              )}
              {user?.isAdmin && (
                <Button 
                  onClick={() => navigate('/admin')} 
                  className="px-8 py-6 text-white bg-red-600 hover:bg-red-700"
                >
                  <Shield className="w-5 h-5 mr-2" />
                  Admin Portal
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="bg-gray-900/50 py-24">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-white text-center mb-16">
            Why Choose Race Photo Finder?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-gray-800/50 p-8 rounded-xl border border-gray-700/50 hover:border-accent/50 transition-colors"
              >
                <div className="mb-6">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-white mb-4">
                  {feature.title}
                </h3>
                <p className="text-gray-300">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
    </div>
  );
};

export default HomePage;