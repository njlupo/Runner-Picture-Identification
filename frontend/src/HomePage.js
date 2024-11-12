import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Camera, Users, Database, BarChart, Clock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './components/ui/card';
import { Button } from './components/ui/button';

const HomePage = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: <Camera className="h-8 w-8 mb-4 text-blue-500" />,
      title: "Automated Bib Detection",
      description: "Advanced image processing to automatically detect and extract runner bib numbers from race photos."
    },
    {
      icon: <Search className="h-8 w-8 mb-4 text-blue-500" />,
      title: "Athlete Lookup",
      description: "Quick and efficient search system to find athletes by name, team, or bib number across multiple events."
    },
    {
      icon: <Database className="h-8 w-8 mb-4 text-blue-500" />,
      title: "Meet Management",
      description: "Comprehensive meet data handling with support for athlete entries, team information, and event details."
    },
    {
      icon: <Clock className="h-8 w-8 mb-4 text-blue-500" />,
      title: "Real-time Processing",
      description: "Process race photos in real-time with our efficient batch processing system."
    },
    {
      icon: <Users className="h-8 w-8 mb-4 text-blue-500" />,
      title: "Team Tracking",
      description: "Keep track of athletes by team with detailed performance history and photo records."
    },
    {
      icon: <BarChart className="h-8 w-8 mb-4 text-blue-500" />,
      title: "Analytics",
      description: "Comprehensive statistics and insights for meets, teams, and individual athletes."
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-white">
        <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-6xl">
              Runner Picture Identification
            </h1>
            <p className="mt-6 text-lg leading-8 text-gray-600">
              Automate your race photo management with advanced bib number detection and comprehensive athlete tracking.
            </p>
            <div className="mt-10 flex items-center justify-center gap-x-6">
              <Button className="px-6 py-2">Get Started</Button>
              <Button variant="outline" className="px-6 py-2">Learn More</Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="py-16 bg-gray-50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900">
              Powerful Features
            </h2>
            <p className="mt-4 text-lg text-gray-600">
              Everything you need to manage race photos and track athletes efficiently
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Card key={index} className="bg-white">
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center text-center">
                    {feature.icon}
                    <CardTitle className="mb-2">{feature.title}</CardTitle>
                    <CardDescription>{feature.description}</CardDescription>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-white py-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-500">99%</div>
                  <div className="mt-2 text-sm text-gray-600">Detection Accuracy</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-500">500ms</div>
                  <div className="mt-2 text-sm text-gray-600">Average Processing Time</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-500">10K+</div>
                  <div className="mt-2 text-sm text-gray-600">Athletes Tracked</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-500">1M+</div>
                  <div className="mt-2 text-sm text-gray-600">Photos Processed</div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Call to Action with User/Admin Buttons */}
      <div className="bg-blue-500 py-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Ready to get started?
            </h2>
            <p className="mt-4 text-lg text-blue-100">
              Join thousands of race organizers who trust our system
            </p>
            <div className="mt-8 flex justify-center gap-4">
              <Button
                variant="secondary"
                className="px-6 py-2"
                onClick={() => navigate('/user')}
              >
                User Dashboard
              </Button>
              <Button
                variant="secondary"
                className="px-6 py-2"
                onClick={() => navigate('/admin')}
              >
                Admin Dashboard
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;