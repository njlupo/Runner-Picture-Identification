import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader } from 'lucide-react';
import { ArrowLeft, Calendar, Users } from 'lucide-react';
import EntriesTab from './tabs/EntriesTab';
import PhotosTab from './tabs/PhotosTab';
import DetailsTab from './tabs/DetailsTab';
import EditPictureDataTab from './tabs/EditPictureData';
// import BibDetectionTab from './tabs/BibDetectionTab';
import DetectAfterUploadTab from './tabs/DetectAfterUploadTab';
import TestTab from './tabs/testtab';


const EventDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [eventData, setEventData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchEventData = async () => {
      try {
        const response = await fetch(`http://localhost:3001/api/meet/${id}`);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch event data: ${response.statusText}`);
        }

        const data = await response.json();
        setEventData(data);
      } catch (err) {
        console.error('Error:', err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchEventData();
    }
  }, [id]);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    if (dateStr.length === 8) {
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      return `${month}/${day}/${year}`;
    }
    return dateStr;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-blue-950 flex items-center justify-center">
        <div className="relative">
          <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full animate-pulse" />
          <div className="relative bg-gray-900/80 p-8 rounded-2xl backdrop-blur-lg border border-gray-800/50 shadow-2xl">
            <Loader className="w-10 h-10 animate-spin text-blue-400" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-blue-950 flex items-center justify-center p-4">
        <div className="relative max-w-md w-full">
          <div className="absolute inset-0 bg-red-500/10 blur-xl rounded-3xl" />
          <Card className="relative bg-gray-900/80 backdrop-blur-lg border border-red-500/20 shadow-2xl">
            <div className="p-8 text-center">
              <div className="inline-block p-3 bg-red-500/10 rounded-2xl mb-4">
                <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center">
                  <span className="text-2xl">⚠️</span>
                </div>
              </div>
              <h3 className="text-xl font-semibold text-red-400 mb-2">Error Loading Event</h3>
              <p className="mb-6 text-gray-400">{error}</p>
              <Button 
                onClick={() => navigate('/admin')}
                className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105"
              >
                Return to Admin
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-blue-950">
      <Header />
      <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
        <div className="space-y-6">
          {/* Header with Back Button */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8">
            <Button
              variant="ghost"
              className="text-gray-400 hover:text-white hover:bg-white/5 transition-all duration-300 w-fit group relative overflow-hidden rounded-xl"
              onClick={() => navigate('/admin')}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/0 via-blue-600/10 to-blue-600/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500" />
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                {eventData?.meet_info?.name || 'Event Details'}
              </h1>
              <p className="text-sm text-gray-500 mt-1">Event ID: {id}</p>
            </div>
          </div>

          {/* Meet Info Card */}
          <Card className="relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-gray-900/90 to-gray-800/90 backdrop-blur-xl" />
            <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent" />
            <div className="relative p-8">
              <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                <div className="flex-1 space-y-2">
                  <h2 className="text-xl font-semibold text-white">
                    {eventData?.meet_info?.name || 'Unnamed Meet'}
                  </h2>
                  <div className="h-1 w-20 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full" />
                </div>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex items-center text-gray-300 bg-gray-800/50 rounded-2xl px-5 py-3 border border-gray-700/50">
                    <Calendar className="w-5 h-5 mr-3 text-blue-400" />
                    <span className="font-medium">{formatDate(eventData?.meet_info?.meet_date)}</span>
                  </div>
                  <div className="flex items-center text-gray-300 bg-gray-800/50 rounded-2xl px-5 py-3 border border-gray-700/50">
                    <Users className="w-5 h-5 mr-3 text-blue-400" />
                    <span className="font-medium">{eventData?.detailed_stats?.total_athletes || 0} Athletes</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Tabs */}
          <Tabs defaultValue="entries" className="w-full">
            <TabsList className="relative bg-gray-900/50 backdrop-blur-xl border border-gray-800/50 w-full justify-start h-14 mb-6 p-1.5 rounded-2xl">
              <TabsTrigger 
                value="entries"
                className="flex-1 sm:flex-none px-8 rounded-xl h-10 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white transition-all duration-300"
              >
                Entries
              </TabsTrigger>
              <TabsTrigger 
                value="photos"
                className="flex-1 sm:flex-none px-8 rounded-xl h-10 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white transition-all duration-300"
              >
                Photos
              </TabsTrigger>
              <TabsTrigger 
                value="details"
                className="flex-1 sm:flex-none px-8 rounded-xl h-10 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white transition-all duration-300"
              >
                Details
              </TabsTrigger>
              <TabsTrigger 
                value="edit-picture-data"
                className="flex-1 sm:flex-none px-8 rounded-xl h-10 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white transition-all duration-300"
              >
                Edit Picture Data
              </TabsTrigger>


              <TabsTrigger 
                value="test_tab"  
                className="flex-1 sm:flex-none px-8 rounded-xl h-10 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white transition-all duration-300"
              >
                Test_tab
              </TabsTrigger>

              <TabsTrigger 
                value="detect-after-upload"
                className="flex-1 sm:flex-none px-8 rounded-xl h-10 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-700 data-[state=active]:text-white transition-all duration-300"
              >
                Detect After Upload
              </TabsTrigger>
            </TabsList>

            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 via-transparent to-transparent pointer-events-none" />
              <TabsContent value="entries">
                <EntriesTab eventData={eventData} />
              </TabsContent>

              <TabsContent value="photos">
                <PhotosTab eventData={eventData} />
              </TabsContent>

              <TabsContent value="details">
                <DetailsTab eventData={eventData} />
              </TabsContent>

              <TabsContent value="edit-picture-data">
                <EditPictureDataTab eventData={eventData} />
              </TabsContent>


             
              <TabsContent value="test_tab">  
                <TestTab eventData={eventData} />  
              </TabsContent>

              <TabsContent value="detect-after-upload">
                <DetectAfterUploadTab eventData={eventData} />
              </TabsContent>

            </div>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default EventDetails;