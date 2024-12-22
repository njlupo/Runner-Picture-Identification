import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext, AuthModal } from '../components/auth/AuthComponents';
import Header from '../components/Header';
import { UserCircle, Shield, Camera, LogIn } from 'lucide-react';

const ActionButton = ({ icon: Icon, text, variant = "primary", onClick, className = "" }) => {
  const variants = {
    primary: "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20",
    outline: "bg-transparent hover:bg-white/5 text-white border border-white/20",
    admin: "bg-indigo-900 hover:bg-indigo-800 text-white shadow-lg shadow-indigo-900/20",
  };

  return (
    <button
      onClick={onClick}
      className={`
        group relative flex items-center gap-3 px-4 py-2.5 w-full sm:w-auto
        rounded-lg transition-all duration-200
        focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-gray-900
        ${variants[variant]}
        active:scale-95
        ${className}
      `}
    >
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5 transition-transform group-hover:-rotate-6" />
        <span className="font-medium">{text}</span>
      </div>
      
      {/* Hover glow effect */}
      <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-white/0 via-white/10 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity blur" />
    </button>
  );
};

const HomePage = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const features = [
    {
      icon: <Camera className="w-8 h-8 md:w-12 md:h-12 text-indigo-400" />,
      title: "Professional Race Photography",
      description: "High-quality photos captured by experienced photographers at every event"
    },
    {
      icon: <UserCircle className="w-8 h-8 md:w-12 md:h-12 text-indigo-400" />,
      title: "Athlete-Centric Search",
      description: "Easily find your photos using our advanced search system"
    },
    {
      icon: <Shield className="w-8 h-8 md:w-12 md:h-12 text-indigo-400" />,
      title: "Secure Platform",
      description: "Your photos are safe and accessible only to authorized users"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-950 to-indigo-950">
      <Header />
      
      <div className="relative h-[400px] md:h-[600px]">
        <div className="absolute inset-0 bg-[url('/images/track.jpg')] bg-cover bg-center" 
             style={{ backgroundPosition: '50% 30%' }} />
        <div className="absolute inset-0 bg-gradient-to-r from-gray-950/95 via-gray-950/70 to-transparent" />
        
        <div className="relative z-20 h-full max-w-7xl mx-auto px-4 flex items-center">
          <div className="w-full md:max-w-2xl">
            <h1 className="text-3xl md:text-5xl font-bold text-white mb-4 md:mb-6 tracking-tight">
              Capture Your Racing Moments
            </h1>
            <p className="text-lg md:text-xl text-gray-200 mb-6 md:mb-8 leading-relaxed">
              Professional race photography made accessible. Find and purchase high-quality photos from your latest events.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <ActionButton
                icon={Camera}
                text="Find Your Photos"
                variant="primary"
                onClick={() => navigate('/user-portal')}
              />
              
              {!user && (
                <ActionButton
                  icon={LogIn}
                  text="Login"
                  variant="outline"
                  onClick={() => setShowAuthModal(true)}
                />
              )}
              
              {user?.isAdmin && (
                <ActionButton
                  icon={Shield}
                  text="Admin Portal"
                  variant="admin"
                  onClick={() => navigate('/admin')}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-gray-900/30 py-12 md:py-24 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-white text-center mb-8 md:mb-16">
            Why Choose Race Photo Finder?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-12">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-gray-900/30 p-6 md:p-8 rounded-xl border border-indigo-500/20 hover:border-indigo-500/50 transition-colors backdrop-blur-sm"
              >
                <div className="mb-4 md:mb-6">{feature.icon}</div>
                <h3 className="text-lg md:text-xl font-semibold text-white mb-3 md:mb-4">
                  {feature.title}
                </h3>
                <p className="text-sm md:text-base text-gray-300">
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