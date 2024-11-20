import React, { useState, useRef } from 'react';
import Header from '../components/Header';
import { Button } from '../components/ui/button';
import { Upload, Plus, X, Loader, Trash2, Search } from 'lucide-react';

const AdminPortal = () => {
  const [entries, setEntries] = useState([
    { id: 1, event: 'Marathon 2024', date: '2024-03-15', count: 1250 },
    { id: 2, event: '5K Spring Run', date: '2024-04-01', count: 850 }
  ]);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [meetName, setMeetName] = useState('');
  const [meetDate, setMeetDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const fileInputRef = useRef(null);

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
      
      const response = await fetch('http://localhost:5000/api/process-meet', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to process meet');
      }

      const data = await response.json();
      
      setEntries(prev => [...prev, {
        id: data.meet_id,
        event: meetName,
        date: meetDate,
        count: data.total_entries
      }]);

      setShowUploadDialog(false);
      setMeetName('');
      setMeetDate('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      alert(`Successfully processed ${data.total_entries} entries for ${data.total_athletes} athletes`);
      
    } catch (error) {
      console.error('Error processing CSV:', error);
      alert(error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteMeet = (meetId) => {
    if (window.confirm('Are you sure you want to delete this meet?')) {
      setEntries(prev => prev.filter(entry => entry.id !== meetId));
    }
  };

  const filteredEntries = entries.filter(entry =>
    entry.event.toLowerCase().includes(searchTerm.toLowerCase()) ||
    entry.date.includes(searchTerm)
  );

  const formatDate = (dateStr) => {
    if (dateStr.length === 8) {
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      return `${month}/${day}/${year}`;
    }
    return dateStr;
  };

  return (
    <div className="min-h-screen bg-gray-950">
      <Header />
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="space-y-8">
          <div className="flex justify-between items-center">
            <h1 className="text-4xl font-bold text-white">Admin Dashboard</h1>
            <div className="space-x-4">
              <Button 
                className="bg-accent hover:bg-accent/90"
                onClick={() => setShowUploadDialog(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                New Event
              </Button>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Upload className="w-4 h-4 mr-2" />
                Upload Photos
              </Button>
            </div>
          </div>

          {/* Upload Dialog */}
          {showUploadDialog && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-gray-900 p-6 rounded-lg max-w-md w-full">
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
                    className="w-full bg-accent hover:bg-accent/90"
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

          {/* Search and Table */}
          <div className="bg-gray-900 rounded-lg p-6">
            <div className="flex gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <input 
                  type="text"
                  placeholder="Search events..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
                />
              </div>
            </div>

            <div className="rounded-md border border-gray-800">
              <table className="w-full">
                <thead className="bg-gray-800/50">
                  <tr>
                    <th className="py-3 px-4 text-left text-sm font-medium text-gray-200">Event Name</th>
                    <th className="py-3 px-4 text-left text-sm font-medium text-gray-200">Date</th>
                    <th className="py-3 px-4 text-left text-sm font-medium text-gray-200">Entries</th>
                    <th className="py-3 px-4 text-right text-sm font-medium text-gray-200">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id} className="border-t border-gray-800">
                      <td className="py-3 px-4 text-sm text-gray-200">{entry.event}</td>
                      <td className="py-3 px-4 text-sm text-gray-200">{formatDate(entry.date)}</td>
                      <td className="py-3 px-4 text-sm text-gray-200">{entry.count}</td>
                      <td className="py-3 px-4 text-right">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          className="hover:bg-red-900/20 text-red-400"
                          onClick={() => handleDeleteMeet(entry.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPortal;