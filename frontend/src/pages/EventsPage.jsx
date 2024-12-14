import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader, ArrowLeft, Calendar, Users, Trophy } from 'lucide-react';
import EntriesTab from './tabs/EntriesTab';
import PhotosTab from './tabs/PhotosTab';
import DetailsTab from './tabs/DetailsTab';
import EditPictureDataTab from './tabs/EditPictureData';
import DetectAfterUploadTab from './tabs/DetectAfterUploadTab';
import TestTab from './tabs/testtab';

const EventHeader = ({ eventData, onBack }) => {
  const formatDate = (dateStr) => {
    if (!dateStr) {
      console.log('No date string provided');
      return null;
    }

    // Log the input for debugging
    console.log('Formatting date string:', dateStr);

    // Handle different date formats
    let formattedDate = null;

    try {
      // Try YYYYMMDD format
      if (dateStr.length === 8) {
        const year = dateStr.substring(0, 4);
        const month = dateStr.substring(4, 6);
        const day = dateStr.substring(6, 8);
        
        const date = new Date(year, parseInt(month) - 1, day);
        
        if (!isNaN(date.getTime())) {
          formattedDate = new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric'
          }).format(date);
        }
      }
      // Try ISO date format
      else if (dateStr.includes('-')) {
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
          formattedDate = new Intl.DateTimeFormat('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric'
          }).format(date);
        }
      }

      return formattedDate || dateStr; // Return original string if formatting fails
    } catch (err) {
      console.error('Error formatting date:', err);
      return dateStr; // Return original string on error
    }
  };

  // Try all possible date field locations
  const getDateFromData = (data) => {
    if (!data) return null;
    
    const possibleFields = [
      data?.meet_info?.date,
      data?.meet_info?.meet_date,
      data?.date,
      data?.meet_date,
      // Add any other possible date field paths here
    ];

    // Log all possible date fields for debugging
    console.log('Possible date fields:', possibleFields);

    return possibleFields.find(field => field) || null;
  };

  const meetDate = getDateFromData(eventData);
  const formattedDate = formatDate(meetDate);

  return (
    <div className="relative h-[300px]">
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url('/images/track.jpg')` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#020619]/95 via-[#020619]/70 to-transparent" />
      <div className="absolute inset-0 border-b border-black shadow-[0px_0px_6px_1px_rgba(255,255,255,0.3)]" />
      
      <div className="relative z-10 h-full max-w-7xl mx-auto px-4 flex flex-col justify-center">
        <Button
          variant="ghost"
          className="w-fit text-white/70 hover:text-white hover:bg-white/10 mb-4 group transition-all"
          onClick={onBack}
        >
          <ArrowLeft className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-1" />
          Back to Events
        </Button>
        
        <div className="space-y-6">
          <div>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors bg-[#B91C1C] text-white mb-2 border-transparent">
              Track Meet Series
            </div>
            <h1 className="text-5xl font-bold text-white font-serif">
              {eventData?.meet_info?.name || 'Event Details'}
            </h1>
          </div>
          
          <div className="flex flex-wrap gap-4">
            {formattedDate && (
              <div className="flex items-center text-white bg-white/5 backdrop-blur-lg rounded-lg px-4 py-2.5 border border-white/10 shadow-lg">
                <Calendar className="w-5 h-5 mr-3 text-[#B91C1C]" />
                <span>{formattedDate}</span>
              </div>
            )}
            
            <div className="flex items-center text-white bg-white/5 backdrop-blur-lg rounded-lg px-4 py-2.5 border border-white/10 shadow-lg">
              <Users className="w-5 h-5 mr-3 text-[#B91C1C]" />
              <span>{eventData?.detailed_stats?.total_athletes || 0} Athletes</span>
            </div>
            
            <div className="flex items-center text-white bg-white/5 backdrop-blur-lg rounded-lg px-4 py-2.5 border border-white/10 shadow-lg">
              <Trophy className="w-5 h-5 mr-3 text-[#B91C1C]" />
              <span>{eventData?.detailed_stats?.events_count || 0} Events</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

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
        
        // Log the fetched data for debugging
        console.log('Fetched event data:', data);
        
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#020619] flex items-center justify-center">
        <div className="flex flex-col items-center justify-center py-12">
          <Loader className="w-8 h-8 animate-spin text-[#B91C1C]" />
          <p className="mt-4 text-white/50">Loading event details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#020619] flex items-center justify-center p-4">
        <Card className="bg-[#0e1117] border border-[#B91C1C]/20 max-w-md w-full">
          <div className="p-8 text-center">
            <div className="inline-block p-3 bg-[#B91C1C]/10 rounded-2xl mb-4">
              <div className="w-12 h-12 rounded-xl bg-[#B91C1C]/20 flex items-center justify-center">
                <span className="text-2xl">⚠️</span>
              </div>
            </div>
            <h3 className="text-xl font-semibold text-[#B91C1C] mb-2">Error Loading Event</h3>
            <p className="mb-6 text-gray-400">{error}</p>
            <Button 
              onClick={() => navigate('/admin')}
              className="bg-[#B91C1C] hover:bg-[#DC2626] text-white"
            >
              Return to Admin
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020619]">
      <Header />
      
      <div className="relative">
        <EventHeader 
          eventData={eventData} 
          onBack={() => navigate('/admin')} 
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        <Tabs defaultValue="entries" className="w-full">
          <TabsList className="bg-[#0e1117] border border-white/10 w-full justify-start mb-8 rounded-lg p-1">
            <TabsTrigger 
              value="entries"
              className="flex-1 sm:flex-none px-8 rounded-md data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
            >
              Entries
            </TabsTrigger>
            <TabsTrigger 
              value="photos"
              className="flex-1 sm:flex-none px-8 rounded-md data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
            >
              Photos
            </TabsTrigger>
            <TabsTrigger 
              value="details"
              className="flex-1 sm:flex-none px-8 rounded-md data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
            >
              Details
            </TabsTrigger>
            <TabsTrigger 
              value="edit-picture-data"
              className="flex-1 sm:flex-none px-8 rounded-md data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
            >
              Edit Picture Data
            </TabsTrigger>
            <TabsTrigger 
              value="test_tab"
              className="flex-1 sm:flex-none px-8 rounded-md data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
            >
              Test Tab
            </TabsTrigger>
            <TabsTrigger 
              value="detect-after-upload"
              className="flex-1 sm:flex-none px-8 rounded-md data-[state=active]:bg-[#B91C1C] data-[state=active]:text-white"
            >
              Detect After Upload
            </TabsTrigger>
          </TabsList>

          <div className="bg-[#0e1117] rounded-lg border border-white/10 p-6">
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
  );
};

export default EventDetails;