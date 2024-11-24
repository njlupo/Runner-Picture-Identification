import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Loader } from 'lucide-react';
import { ArrowLeft, Calendar, Users } from 'lucide-react';

const EventDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [eventData, setEventData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [columns, setColumns] = useState([]);

  useEffect(() => {
    const fetchEventData = async () => {
      try {
        console.log('Fetching data for meet:', id);
        const response = await fetch(`http://localhost:3001/api/meet/${id}`);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch event data: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('Received event data:', data);

        // Dynamically determine columns from the first entry
        if (data.entries && data.entries.length > 0) {
          const firstEntry = data.entries[0];
          const cols = getAllProperties(firstEntry);
          setColumns(cols);
        }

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

  // Function to recursively get all properties from an object
  const getAllProperties = (obj, prefix = '') => {
    let properties = [];
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const value = obj[key];
        const newPrefix = prefix ? `${prefix}.${key}` : key;
        
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          // Recursively get properties of nested objects
          properties = [...properties, ...getAllProperties(value, newPrefix)];
        } else {
          properties.push({
            key: newPrefix,
            label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')
          });
        }
      }
    }
    return properties;
  };

  // Function to safely get nested object value
  const getNestedValue = (obj, path) => {
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
  };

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
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <Loader className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-white text-center">
          <p className="mb-4">Error: {error}</p>
          <Button onClick={() => navigate('/admin')}>Return to Admin</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <Header />
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="space-y-8">
          {/* Header with Back Button */}
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              className="text-gray-400 hover:text-white"
              onClick={() => navigate('/admin')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <h1 className="text-4xl font-bold text-white">
              {eventData?.meet_info?.name || 'Event Details'}
            </h1>
          </div>

          {/* Meet Info Card */}
          <Card className="bg-gray-900">
            <CardContent className="pt-6">
              <div className="flex items-center space-x-8">
                <div className="flex-1">
                  <h2 className="text-lg font-semibold text-white">
                    {eventData?.meet_info?.name || 'Unnamed Meet'}
                  </h2>
                </div>
                <div className="flex items-center text-gray-400">
                  <Calendar className="w-4 h-4 mr-2" />
                  <span>{formatDate(eventData?.meet_info?.meet_date)}</span>
                </div>
                <div className="flex items-center text-gray-400">
                  <Users className="w-4 h-4 mr-2" />
                  <span>{eventData?.detailed_stats?.total_athletes || 0} Athletes</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Entries Table */}
          {eventData?.entries && eventData.entries.length > 0 ? (
            <Card className="bg-gray-900">
              <CardHeader>
                <CardTitle>Meet Entries ({eventData.entries.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-800">
                        {columns.map((col) => (
                          <th key={col.key} className="text-left py-3 text-gray-400 px-4">
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {eventData.entries.map((entry, index) => (
                        <tr key={entry.id || index} className="border-b border-gray-800">
                          {columns.map((col) => (
                            <td key={col.key} className="py-3 text-gray-200 px-4">
                              {getNestedValue(entry, col.key)?.toString() || 'N/A'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-gray-900">
              <CardContent className="py-6">
                <p className="text-center text-gray-400">No entries found for this meet</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default EventDetails;