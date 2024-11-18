import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header'; 
import { Button } from '../components/ui/button';
import { UserCircle, Shield } from 'lucide-react';

const BackgroundSlideshow = () => {
  const images = [
    '/images/1.jpg',  
    '/images/2.jpg',
    '/images/3.jpg'
  ];
  const [currentImage, setCurrentImage] = React.useState(0);

  React.useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImage((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="fixed inset-0 -z-10">
      {images.map((img, index) => (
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
          />
        </div>
      ))}
    </div>
  );
};

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-950/50">
      <Header />
      <BackgroundSlideshow />
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex flex-col items-center justify-center min-h-[80vh] relative z-10">
          <h1 className="text-4xl md:text-6xl font-bold text-white text-center mb-12">
            Welcome to Race Photo Finder
          </h1>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-2xl">
            <Button
              onClick={() => navigate('/user-portal')}
              className="p-8 bg-accent hover:bg-accent/90 text-gray-900 group"
            >
              <div className="flex flex-col items-center space-y-4">
                <UserCircle className="w-12 h-12 group-hover:scale-110 transition-transform" />
                <span className="text-xl font-semibold">User Portal</span>
              </div>
            </Button>

            <Button
              onClick={() => navigate('/admin')}
              className="p-8 bg-gray-800 hover:bg-gray-800/90 text-white group"
            >
              <div className="flex flex-col items-center space-y-4">
                <Shield className="w-12 h-12 group-hover:scale-110 transition-transform" />
                <span className="text-xl font-semibold">Admin Portal</span>
              </div>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;