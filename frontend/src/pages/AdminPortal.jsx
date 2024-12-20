import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Upload, Plus, X, Loader, Trash2, Search, Camera } from 'lucide-react';

const formatDate = (dateStr) => {
  if (!dateStr?.length === 8) return 'N/A';
  const year = dateStr.substring(0, 4);
  const month = dateStr.substring(4, 6);
  const day = dateStr.substring(6, 8);
  return `${month}/${day}/${year}`;
};

const MeetCard = React.memo(({ meet, onDelete, isDeleting }) => {
  const navigate = useNavigate();

  const handleClick = (e) => {
    if (!e.target.closest('.delete-button-section')) {
      navigate(`/admin/events/${meet.id}`);
    }
  };

  const handleDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onDelete(meet.id);
    return false;
  };

  return (
    <div className="group perspective-1000">
      <div className="relative transition-all duration-300 transform-gpu group-hover:scale-105 group-hover:-rotate-1 preserve-3d">
        <div 
          className="relative bg-[#f4e4bc] rounded-lg overflow-hidden shadow-xl cursor-pointer"
          onClick={handleClick}
        >
          <div className="relative">
            <div className="h-2 bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#B91C1C]" />
            <div className="bg-[#B91C1C] text-white py-2 px-4 clip-path-slant-bottom border-b-4 border-[#7d1414]">
              <div className="absolute inset-0 bg-black/20" />
              <div className="relative">
                <div className="text-xs uppercase tracking-wider font-bold opacity-80">Track Meet Series</div>
                <h3 className="text-xl font-bold truncate font-serif">
                  {meet.meet_info?.name || 'Unnamed Meet'}
                </h3>
              </div>
            </div>
          </div>

          <div className="relative p-3">
            <div className="aspect-[3/4] overflow-hidden rounded-sm border-8 border-white shadow-inner relative ring-1 ring-black/20">
              {meet.photos?.length > 0 ? (
                <img
                  src={meet.photos[0].url}
                  alt={meet.meet_info?.name}
                  className="w-full h-full object-cover transition-all duration-500 transform group-hover:scale-110"
                  style={{ filter: 'sepia(30%) contrast(110%) brightness(90%)' }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-100">
                  <Camera className="w-16 h-16 text-gray-400" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-60" />
              <div className="absolute inset-0 bg-[#B91C1C]/5" />
            </div>
          </div>

          <div className="bg-[#B91C1C] text-white py-1 px-4 clip-path-slant-top border-t-4 border-[#7d1414] mt-2">
            <div className="flex justify-between items-center text-sm font-mono">
              <span>{formatDate(meet.meet_info?.date)}</span>
              <span className="bg-[#7d1414] px-2 py-0.5 rounded">
                {meet.stats?.total_athletes || 0} Athletes
              </span>
            </div>
          </div>

          <div className="p-4 pb-0 bg-[#f4e4bc]">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="text-center p-2 bg-white/80 rounded shadow-inner">
                <div className="text-[#B91C1C] text-xs font-bold uppercase mb-1 font-serif">Events</div>
                <div className="text-gray-900 font-mono text-lg">{meet.stats?.events_count || '12'}</div>
              </div>
              <div className="text-center p-2 bg-white/80 rounded shadow-inner">
                <div className="text-[#B91C1C] text-xs font-bold uppercase mb-1 font-serif">Photos</div>
                <div className="text-gray-900 font-mono text-lg">{meet.photos?.length || 0}</div>
              </div>
            </div>
          </div>

          <div 
            className="delete-button-section p-4 pt-0 bg-[#f4e4bc]"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              className="w-full bg-white/80 hover:bg-white/90 text-[#B91C1C] border border-[#B91C1C]/20 
                       font-serif uppercase tracking-wider text-sm hover:text-[#7d1414] 
                       focus:ring-2 focus:ring-[#B91C1C]/50 focus:ring-offset-2"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Delete Event
            </Button>
          </div>

          <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-[#7d1414] rounded-tl-lg" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-[#7d1414] rounded-tr-lg" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-[#7d1414] rounded-bl-lg" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-[#7d1414] rounded-br-lg" />
        </div>
      </div>
    </div>
  );
});

const AdminPortal = () => {
  const navigate = useNavigate();
  const [meets, setMeets] = useState([]);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [meetName, setMeetName] = useState('');
  const [meetDate, setMeetDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteInProgress, setDeleteInProgress] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchMeetsAndPhotos();
  }, []);

  const fetchMeetsAndPhotos = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/meets');
      if (!response.ok) throw new Error('Failed to fetch meets');
      const data = await response.json();

      // Get photos for each meet
      const meetsWithPhotos = await Promise.all(
        data.map(async (meet) => {
          try {
            const photosResponse = await fetch(`https://athlete-photo-backend-208677157472.us-central1.run.app/api/meet/${meet.id}/photos`);
            if (!photosResponse.ok) throw new Error('Failed to fetch photos');
            const photos = await photosResponse.json();
            return { ...meet, photos };
          } catch (error) {
            console.error(`Error fetching photos for meet ${meet.id}:`, error);
            return { ...meet, photos: [] };
          }
        })
      );

      setMeets(meetsWithPhotos);
    } catch (error) {
      console.error('Error:', error);
      alert('Failed to load meets data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const file = fileInputRef.current?.files[0];
    if (!file || file.type !== "text/csv") {
      alert("Please upload a CSV file");
      return;
    }
  
    if (!meetName.trim() || !meetDate.trim()) {
      alert("Please fill in both meet name and date");
      return;
    }
  
    const dateRegex = /^\d{8}$/;
    if (!dateRegex.test(meetDate)) {
      alert("Please enter date in YYYYMMDD format");
      return;
    }
  
    try {
      setIsProcessing(true);
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('meetName', meetName);
      formData.append('meetDate', meetDate);
      
      // Update the URL to point to the Express server
      const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/process-meet', {
        method: 'POST',
        body: formData,
      });
  
      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error;
        } catch {
          errorMessage = errorText || 'Failed to process meet';
        }
        throw new Error(errorMessage);
      }
  
      const data = await response.json();
      
      await fetchMeetsAndPhotos();
  
      setShowUploadDialog(false);
      setMeetName('');
      setMeetDate('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      const successMessage = `Successfully processed ${data.total_entries || 0} entries` + 
        (data.total_athletes ? ` for ${data.total_athletes} athletes` : '');
      alert(successMessage);
      
    } catch (error) {
      console.error('Error processing CSV:', error);
      alert(error.message || 'An error occurred while processing the meet data');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteMeet = async (meetId) => {
    const confirmMessage = 'Are you sure you want to delete this meet?\n\n' +
      'This will:\n' +
      '- Delete all meet data and photos\n' +
      '- Remove all references from athlete records\n' +
      '- This action cannot be undone';

    if (!window.confirm(confirmMessage)) return;

    try {
      setDeleteInProgress(meetId);
      
      const response = await fetch(`https://athlete-photo-backend-208677157472.us-central1.run.app/api/meets/${meetId}`, {
        method: 'DELETE'
      });

      if (!response.ok) throw new Error('Failed to delete meet');

      // Refresh the meets list
      await fetchMeetsAndPhotos();
      
    } catch (error) {
      console.error('Error deleting meet:', error);
      alert('Failed to delete meet. Please try again.');
    } finally {
      setDeleteInProgress(null);
    }
  };

  const filteredMeets = meets.filter(meet => {
    const searchLower = searchTerm.toLowerCase();
    return (
      meet.meet_info?.name?.toLowerCase().includes(searchLower) ||
      meet.meet_info?.date?.includes(searchTerm)
    );
  });

  return (
    <div className="min-h-screen bg-[#020619]">
      <Header />
      
      <div className="relative">
        <div className="relative h-[300px]">
          <div 
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('/images/track.jpg')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#020619]/95 via-[#020619]/70 to-transparent" />
          <div className="absolute inset-0 border-b border-black shadow-[0px_0px_6px_1px_rgba(255,255,255,0.3)]" />
          
          <div className="relative z-10 h-full max-w-7xl mx-auto px-4 flex flex-col justify-center">
            <h1 className="text-5xl font-bold text-white mb-8">Event Manager</h1>
            
            <div className="flex gap-4 items-center">
              <div className="relative flex-1 max-w-2xl">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
                <input 
                  type="text"
                  placeholder="Search events..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 py-6 bg-white/5 border border-white/10 rounded-lg text-white
                            placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#B91C1C]/50
                            transition-all duration-300"
                />
              </div>
              <Button 
                className="bg-[#B91C1C] hover:bg-[#DC2626] text-white py-6 px-6"
                onClick={() => setShowUploadDialog(true)}
              >
                <Plus className="w-5 h-5 mr-2" />
                New Event
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader className="w-8 h-8 animate-spin text-[#B91C1C]" />
            <p className="mt-4 text-white/50">Loading events...</p>
          </div>
        ) : filteredMeets.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-white/50">No events found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {filteredMeets.map((meet) => (
              <MeetCard
                key={meet.id}
                meet={meet}
                onDelete={handleDeleteMeet}
                isDeleting={deleteInProgress === meet.id}
              />
            ))}
          </div>
        )}
      </div>

      {showUploadDialog && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#0e1117] p-6 rounded-lg max-w-md w-full border border-white/20">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-white">Upload Event Data</h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setShowUploadDialog(false);
                  setMeetName('');
                  setMeetDate('');
                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                  }
                }}
                className="text-gray-400 hover:text-white"
                disabled={isProcessing}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Meet Name
                </label>
                <input
                  type="text"
                  value={meetName}
                  onChange={(e) => setMeetName(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
                  placeholder="Enter meet name"
                  disabled={isProcessing}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Meet Date
                </label>
                <input
                  type="text"
                  value={meetDate}
                  onChange={(e) => setMeetDate(e.target.value)}
                  placeholder="YYYYMMDD"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
                  disabled={isProcessing}
                />
                <p className="text-xs text-gray-400 mt-1">Format: YYYYMMDD (e.g., 20240315)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  CSV File
                </label>
                <input
                  type="file"
                  accept=".csv"
                  ref={fileInputRef}
                  className="block w-full text-sm text-gray-400
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-md file:border-0
                    file:text-sm file:font-semibold
                    file:bg-accent file:text-gray-900
                    hover:file:bg-accent/90"
                  disabled={isProcessing}
                />
              </div>

              <Button 
                type="submit"
                className="w-full bg-[#B91C1C] hover:bg-[#DC2626] text-white"
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <>
                    <Loader className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Upload'
                )}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPortal;