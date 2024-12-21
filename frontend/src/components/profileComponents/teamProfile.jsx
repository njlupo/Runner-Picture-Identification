import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Users2, Camera, Trophy, Calendar, MapPin, User, Grid, List } from 'lucide-react';
import { Badge } from "@/components/ui/badge";

const TeamProfilePage = ({ 
  teamData = {
    teamLogo: null,
    teamName: "Team Name",
    division: "Division",
    location: "Location",
    totalAthletes: 0,
    totalPhotos: 0,
    foundedYear: "2024",
    championships: [],
    description: "",
    athletes: [],
    photos: []
  }
}) => {
  const [photoViewMode, setPhotoViewMode] = useState('grid');

  // Banner Section Component
  const TeamBanner = () => (
    <div className="relative h-[300px] w-full">
      <div className="absolute inset-0 bg-gradient-to-r from-black/20 to-transparent" />
      
      <div className="relative h-full z-10">
        <div className="max-w-7xl mx-auto px-4 h-full flex items-center">
          <div className="flex items-center gap-12">
            {/* Team Logo Section */}
            <div className="relative">
              <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-red-500/20 to-red-500/5 blur-xl" />
              <div className="absolute -inset-3 rounded-full bg-gradient-to-r from-red-500/10 to-transparent blur-md" />
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-red-500/20 via-red-500/10 to-transparent blur-sm" />
              
              <div className="relative h-56 w-56 rounded-full overflow-hidden border border-white/10">
                {teamData.teamLogo ? (
                  <img 
                    src={teamData.teamLogo} 
                    alt={teamData.teamName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-gray-900 to-gray-800 flex items-center justify-center">
                    <Users2 className="h-32 w-32 text-gray-700" />
                  </div>
                )}
              </div>
            </div>

            {/* Info Section */}
            <div className="flex flex-col gap-6">
              <div>
                <Badge 
                  variant="secondary" 
                  className="bg-white/5 text-white hover:bg-white/10 mb-3 border-0"
                >
                  {teamData.division}
                </Badge>
                
                <h1 className="text-6xl font-bold text-white mb-3 tracking-tight">
                  {teamData.teamName}
                </h1>
                <div className="flex items-center text-white/70 font-light">
                  <MapPin className="w-5 h-5 mr-2 text-red-500/80" />
                  <p className="text-xl">
                    {teamData.location}
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2.5 border border-white/5">
                  <Users2 className="w-5 h-5 mr-3 text-red-500/80" />
                  <span className="font-medium">{teamData.totalAthletes} Athletes</span>
                </div>

                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2.5 border border-white/5">
                  <Camera className="w-5 h-5 mr-3 text-red-500/80" />
                  <span className="font-medium">{teamData.totalPhotos} Photos</span>
                </div>

                <div className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2.5 border border-white/5">
                  <Calendar className="w-5 h-5 mr-3 text-red-500/80" />
                  <span className="font-medium">Since {teamData.foundedYear}</span>
                </div>
              </div>

              {teamData.championships.length > 0 && (
                <div className="flex gap-4 mt-2">
                  {teamData.championships.map((championship, index) => (
                    <div 
                      key={index} 
                      className="flex items-center text-white bg-white/5 backdrop-blur-sm rounded-lg px-4 py-2 border border-white/5"
                    >
                      <Trophy className="w-4 h-4 mr-2 text-red-500/80" />
                      <span className="text-sm">
                        <span className="font-semibold">{championship.year}</span>
                        {' '}{championship.title}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Athletes Grid Component
  const AthletesGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {teamData.athletes.map((athlete, index) => (
        <Card 
          key={index}
          className="bg-gray-900/60 border-gray-800/30 hover:border-gray-700/50 cursor-pointer transform hover:scale-105 transition-all duration-200"
        >
          <CardContent className="p-6">
            <div className="flex flex-col items-center space-y-4">
              <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-800 flex items-center justify-center ring-4 ring-gray-800">
                {athlete.photo ? (
                  <img 
                    src={athlete.photo} 
                    alt={`${athlete.firstName} ${athlete.lastName}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-16 h-16 text-gray-600" />
                )}
              </div>
              
              <div className="text-center">
                <h3 className="text-xl font-semibold text-white">
                  {athlete.firstName} {athlete.lastName}
                </h3>
                <p className="text-gray-400 mt-1">
                  {athlete.events.join(', ')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  // Photos Grid Component
  const PhotosGrid = () => (
    <div>
      <div className="flex justify-end mb-4">
        <div className="bg-gray-800/50 rounded-lg p-1 flex gap-1">
          <button
            onClick={() => setPhotoViewMode('grid')}
            className={`p-2 rounded ${photoViewMode === 'grid' ? 'bg-gray-700' : 'hover:bg-gray-700/50'}`}
          >
            <Grid className="w-4 h-4 text-gray-400" />
          </button>
          <button
            onClick={() => setPhotoViewMode('list')}
            className={`p-2 rounded ${photoViewMode === 'list' ? 'bg-gray-700' : 'hover:bg-gray-700/50'}`}
          >
            <List className="w-4 h-4 text-gray-400" />
          </button>
        </div>
      </div>

      <div className={`grid ${photoViewMode === 'grid' ? 'grid-cols-3' : 'grid-cols-1'} gap-4`}>
        {teamData.photos.map((photo, index) => (
          <div 
            key={index}
            className={`relative group cursor-pointer overflow-hidden rounded-lg
                      ${photoViewMode === 'grid' ? 'aspect-square' : 'h-48'}`}
          >
            <img 
              src={photo.url} 
              alt={photo.caption || 'Team photo'}
              className={`w-full h-full object-cover transition-transform duration-300
                         group-hover:scale-105 ${photoViewMode === 'list' ? 'object-contain' : ''}`}
            />
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end">
              <div className="p-4 text-white">
                <p className="font-medium">{photo.caption}</p>
                <p className="text-sm text-gray-300">{photo.date}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950">
      <TeamBanner />
      
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Tabs defaultValue="about" className="space-y-8">
          <TabsList className="bg-gray-900/50 border border-gray-800">
            <TabsTrigger value="about">About</TabsTrigger>
            <TabsTrigger value="athletes">Athletes</TabsTrigger>
            <TabsTrigger value="photos">Photos</TabsTrigger>
          </TabsList>

          <TabsContent value="about">
            <Card className="bg-gray-900/50 border-gray-800">
              <CardContent className="p-6">
                <h2 className="text-2xl font-bold text-white mb-4">About the Team</h2>
                <p className="text-gray-300 leading-relaxed">
                  {teamData.description}
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="athletes">
            <AthletesGrid />
          </TabsContent>

          <TabsContent value="photos">
            <PhotosGrid />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default TeamProfilePage;