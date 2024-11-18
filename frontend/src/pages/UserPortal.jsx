import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Camera } from 'lucide-react';

// Test images - we'll use placeholder images first to verify functionality
const TEST_IMAGES = [
  'https://images.unsplash.com/photo-1552674605-db6ffd4facb5',
  'https://images.unsplash.com/photo-1539794830467-1f1755804d13',
  'https://images.unsplash.com/photo-1576458088443-04a19bb13da6'
];

const BackgroundSlideshow = () => {
  const [currentImage, setCurrentImage] = useState(0);
  const [imagesLoaded, setImagesLoaded] = useState(false);

  useEffect(() => {
    // Preload images
    const loadImages = async () => {
      try {
        const loadPromises = TEST_IMAGES.map(src => {
          return new Promise((resolve, reject) => {
            const img = new Image();
            img.src = src;
            img.onload = resolve;
            img.onerror = reject;
          });
        });
        await Promise.all(loadPromises);
        setImagesLoaded(true);
        console.log('All images loaded successfully');
      } catch (error) {
        console.error('Error loading images:', error);
      }
    };

    loadImages();
  }, []);

  useEffect(() => {
    if (!imagesLoaded) return;

    const interval = setInterval(() => {
      setCurrentImage((prev) => (prev + 1) % TEST_IMAGES.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [imagesLoaded]);

  return (
    <div className="fixed inset-0 -z-10">
      {TEST_IMAGES.map((img, index) => (
        <div
          key={index}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            index === currentImage ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="absolute inset-0 bg-black/50" />
          <img
            src={img}
            alt={`Slide ${index + 1}`}
            className="w-full h-full object-cover"
            onLoad={() => console.log(`Image ${index + 1} loaded`)}
            onError={(e) => console.error(`Error loading image ${index + 1}:`, e)}
          />
        </div>
      ))}
    </div>
  );
};

const UserPortal = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-950/50">
      <Header />
      <BackgroundSlideshow />
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex flex-col items-center justify-center min-h-[80vh] relative z-10">
          <h1 className="text-4xl md:text-6xl font-bold text-white text-center mb-8">
            Find Your Race Photos
          </h1>
          
          <p className="text-xl text-gray-300 text-center max-w-2xl mb-12">
            Search through our database of race photos to find and view your memorable moments.
          </p>
          
          <Button
            onClick={() => navigate('/search')}
            className="p-8 bg-accent hover:bg-accent/90 text-gray-900 group"
          >
            <div className="flex flex-col items-center space-y-4">
              <Camera className="w-12 h-12 group-hover:scale-110 transition-transform" />
              <span className="text-xl font-semibold">Search Photos</span>
            </div>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default UserPortal;