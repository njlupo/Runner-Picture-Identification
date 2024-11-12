// src/components/user/WelcomeScreen.js
import React, { useState, useEffect } from 'react';
import { Button } from '../ui/button';

const WelcomeScreen = ({ onContinue }) => {
  const [currentImage, setCurrentImage] = useState(0);

  // Sample images - replace these URLs with your actual images
  const images = [
    '/api/placeholder/1200/800',
    '/api/placeholder/1200/800',
    '/api/placeholder/1200/800'
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentImage((prev) => (prev + 1) % images.length);
    }, 5000); // Change image every 5 seconds

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative h-screen w-full overflow-hidden">
      {/* Background Slideshow */}
      <div className="absolute inset-0">
        {images.map((img, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              currentImage === index ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={img}
              alt={`Slide ${index + 1}`}
              className="h-full w-full object-cover"
            />
            {/* Overlay to ensure text is readable */}
            <div className="absolute inset-0 bg-black/40" />
          </div>
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10 flex h-full flex-col items-center justify-center text-center text-white">
        <h1 className="mb-6 text-5xl font-bold">Find Your Race Photos</h1>
        <p className="mb-8 text-xl">Tap anywhere to continue</p>
        <Button
          onClick={onContinue}
          variant="secondary"
          className="text-lg px-8 py-6"
        >
          Continue
        </Button>
      </div>
    </div>
  );
};

export default WelcomeScreen;