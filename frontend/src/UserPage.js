// src/UserPage.js
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WelcomeScreen from './components/user/WelcomeScreen';
import SearchScreen from './components/user/SearchScreen';

const UserPage = () => {
  const [currentScreen, setCurrentScreen] = useState('welcome');
  const navigate = useNavigate();

  const handleContinue = () => {
    setCurrentScreen('search');
  };

  const handleBack = () => {
    if (currentScreen === 'search') {
      setCurrentScreen('welcome');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen">
      {currentScreen === 'welcome' ? (
        <WelcomeScreen onContinue={handleContinue} />
      ) : (
        <SearchScreen onBack={handleBack} />
      )}
    </div>
  );
};

export default UserPage;