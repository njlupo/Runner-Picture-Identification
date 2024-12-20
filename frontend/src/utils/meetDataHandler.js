// import React, { useState, useRef, useEffect } from 'react';
// import Header from '../components/Header';
// import { Button } from '../components/ui/button';
// import { Upload, Plus, X, Loader, Trash2, Search, AlertCircle } from 'lucide-react';
// import { Alert, AlertDescription } from '@/components/ui/alert';

// const AdminPortal = () => {
//   const [meets, setMeets] = useState([]);
//   const [showUploadDialog, setShowUploadDialog] = useState(false);
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isLoading, setIsLoading] = useState(true);
//   const [meetName, setMeetName] = useState('');
//   const [meetDate, setMeetDate] = useState('');
//   const [searchTerm, setSearchTerm] = useState('');
//   const [error, setError] = useState(null);
//   const [deleteInProgress, setDeleteInProgress] = useState(null);
//   const fileInputRef = useRef(null);

//   useEffect(() => {
//     fetchMeets();
//   }, []);

//   const fetchMeets = async () => {
//     try {
//       setIsLoading(true);
//       setError(null);
//       const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/meets');
//       if (!response.ok) {
//         throw new Error('Failed to fetch meets');
//       }
//       const data = await response.json();
//       setMeets(data);
//     } catch (error) {
//       console.error('Error fetching meets:', error);
//       setError('Failed to load meets data');
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
    
//     const file = fileInputRef.current?.files[0];
//     if (!file || file.type !== "text/csv") {
//       alert("Please upload a CSV file");
//       return;
//     }
  
//     if (!meetName.trim() || !meetDate.trim()) {
//       alert("Please fill in both meet name and date");
//       return;
//     }
  
//     const dateRegex = /^\d{8}$/;
//     if (!dateRegex.test(meetDate)) {
//       alert("Please enter date in YYYYMMDD format");
//       return;
//     }
  
//     try {
//       setIsProcessing(true);
//       setError(null);
      
//       const formData = new FormData();
//       formData.append('file', file);
//       formData.append('meetName', meetName);
//       formData.append('meetDate', meetDate);
      
//       const response = await fetch('http://localhost:5000/api/process-meet', {
//         method: 'POST',
//         body: formData,
//       });
  
//       if (!response.ok) {
//         const errorText = await response.text();
//         let errorMessage;
//         try {
//           const errorData = JSON.parse(errorText);
//           errorMessage = errorData.error;
//         } catch {
//           errorMessage = errorText || 'Failed to process meet';
//         }
//         throw new Error(errorMessage);
//       }
  
//       const data = await response.json();
      
//       // Update meets list after successful upload
//       await fetchMeets();
  
//       setShowUploadDialog(false);
//       setMeetName('');
//       setMeetDate('');
//       if (fileInputRef.current) {
//         fileInputRef.current.value = '';
//       }
      
//       const successMessage = `Successfully processed ${data.total_entries || 0} entries` + 
//         (data.total_athletes ? ` for ${data.total_athletes} athletes` : '');
//       alert(successMessage);
      
//     } catch (error) {
//       console.error('Error processing CSV:', error);
//       setError(error.message || 'An error occurred while processing the meet data');
//     } finally {
//       setIsProcessing(false);
//     }
//   };

//   const handleDeleteMeet = async (meetId) => {
//     if (!window.confirm('Are you sure you want to delete this meet? This action cannot be undone.')) {
//       return;
//     }

//     try {
//       setDeleteInProgress(meetId);
//       setError(null);

//       const response = await fetch(`https://athlete-photo-backend-208677157472.us-central1.run.app/api/meets/${meetId}`, {
//         method: 'DELETE'
//       });

//       if (!response.ok) {
//         const errorData = await response.json();
//         throw new Error(errorData.error || 'Failed to delete meet');
//       }

//       // Optimistically update the UI
//       setMeets(prevMeets => prevMeets.filter(meet => meet.id !== meetId));
      
//     } catch (error) {
//       console.error('Error deleting meet:', error);
//       setError(`Failed to delete meet: ${error.message}`);
//       // Refresh meets list in case of error to ensure UI is in sync
//       await fetchMeets();
//     } finally {
//       setDeleteInProgress(null);
//     }
//   };

//   const filteredMeets = meets.filter(meet => {
//     const searchLower = searchTerm.toLowerCase();
//     return (
//       meet.meet_info?.name?.toLowerCase().includes(searchLower) ||
//       meet.meet_info?.date?.includes(searchTerm)
//     );
//   });

//   const formatDate = (dateStr) => {
//     if (dateStr?.length === 8) {
//       const year = dateStr.substring(0, 4);
//       const month = dateStr.substring(4, 6);
//       const day = dateStr.substring(6, 8);
//       return `${month}/${day}/${year}`;
//     }
//     return dateStr || 'N/A';
//   };

//   return (
//     <div className="min-h-screen bg-gray-950">
//       <Header />
//       <div className="max-w-7xl mx-auto px-4 py-12">
//         <div className="space-y-8">
//           <div className="flex justify-between items-center">
//             <h1 className="text-4xl font-bold text-white">Admin Dashboard</h1>
//             <div className="space-x-4">
//               <Button 
//                 className="bg-accent hover:bg-accent/90"
//                 onClick={() => setShowUploadDialog(true)}
//               >
//                 <Plus className="w-4 h-4 mr-2" />
//                 New Event
//               </Button>
//             </div>
//           </div>

//           {error && (
//             <Alert variant="destructive">
//               <AlertCircle className="h-4 w-4" />
//               <AlertDescription>{error}</AlertDescription>
//             </Alert>
//           )}

//           {/* Upload Dialog */}
//           {showUploadDialog && (
//             <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
//               <div className="bg-gray-900 p-6 rounded-lg max-w-md w-full">
//                 <div className="flex justify-between items-center mb-4">
//                   <h3 className="text-xl font-semibold text-white">Upload Event Data</h3>
//                   <Button
//                     variant="ghost"
//                     size="icon"
//                     onClick={() => {
//                       setShowUploadDialog(false);
//                       setMeetName('');
//                       setMeetDate('');
//                       if (fileInputRef.current) {
//                         fileInputRef.current.value = '';
//                       }
//                     }}
//                     className="text-gray-400 hover:text-white"
//                     disabled={isProcessing}
//                   >
//                     <X className="h-4 w-4" />
//                   </Button>
//                 </div>

//                 <form onSubmit={handleSubmit} className="space-y-4">
//                   <div>
//                     <label className="block text-sm font-medium text-gray-300 mb-1">
//                       Meet Name
//                     </label>
//                     <input
//                       type="text"
//                       value={meetName}
//                       onChange={(e) => setMeetName(e.target.value)}
//                       className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
//                       placeholder="Enter meet name"
//                       disabled={isProcessing}
//                     />
//                   </div>

//                   <div>
//                     <label className="block text-sm font-medium text-gray-300 mb-1">
//                       Meet Date
//                     </label>
//                     <input
//                       type="text"
//                       value={meetDate}
//                       onChange={(e) => setMeetDate(e.target.value)}
//                       placeholder="YYYYMMDD"
//                       className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
//                       disabled={isProcessing}
//                     />
//                     <p className="text-xs text-gray-400 mt-1">Format: YYYYMMDD (e.g., 20240315)</p>
//                   </div>

//                   <div>
//                     <label className="block text-sm font-medium text-gray-300 mb-1">
//                       CSV File
//                     </label>
//                     <input
//                       type="file"
//                       accept=".csv"
//                       ref={fileInputRef}
//                       className="block w-full text-sm text-gray-400
//                         file:mr-4 file:py-2 file:px-4
//                         file:rounded-md file:border-0
//                         file:text-sm file:font-semibold
//                         file:bg-accent file:text-gray-900
//                         hover:file:bg-accent/90"
//                       disabled={isProcessing}
//                     />
//                   </div>

//                   <Button 
//                     type="submit"
//                     className="w-full bg-accent hover:bg-accent/90"
//                     disabled={isProcessing}
//                   >
//                     {isProcessing ? (
//                       <>
//                         <Loader className="w-4 h-4 mr-2 animate-spin" />
//                         Processing...
//                       </>
//                     ) : (
//                       'Upload'
//                     )}
//                   </Button>
//                 </form>
//               </div>
//             </div>
//           )}

//           {/* Search and Table */}
//           <div className="bg-gray-900 rounded-lg p-6">
//             <div className="flex gap-4 mb-6">
//               <div className="relative flex-1">
//                 <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
//                 <input 
//                   type="text"
//                   placeholder="Search events..." 
//                   value={searchTerm}
//                   onChange={(e) => setSearchTerm(e.target.value)}
//                   className="w-full pl-10 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
//                 />
//               </div>
//             </div>

//             <div className="rounded-md border border-gray-800">
//               <table className="w-full">
//                 <thead className="bg-gray-800/50">
//                   <tr>
//                     <th className="py-3 px-4 text-left text-sm font-medium text-gray-200">Event Name</th>
//                     <th className="py-3 px-4 text-left text-sm font-medium text-gray-200">Date</th>
//                     <th className="py-3 px-4 text-left text-sm font-medium text-gray-200">Athletes</th>
//                     <th className="py-3 px-4 text-right text-sm font-medium text-gray-200">Actions</th>
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {isLoading ? (
//                     <tr>
//                       <td colSpan="4" className="py-8 text-center text-gray-400">
//                         <Loader className="w-6 h-6 animate-spin mx-auto" />
//                         <p className="mt-2">Loading meets...</p>
//                       </td>
//                     </tr>
//                   ) : filteredMeets.length === 0 ? (
//                     <tr>
//                       <td colSpan="4" className="py-8 text-center text-gray-400">
//                         No meets found
//                       </td>
//                     </tr>
//                   ) : (
//                     filteredMeets.map((meet) => (
//                       <tr 
//                         key={meet.id} 
//                         data-meet-id={meet.id}
//                         className={`border-t border-gray-800 ${
//                           deleteInProgress === meet.id ? 'opacity-50' : ''
//                         }`}
//                       >
//                         <td className="py-3 px-4 text-sm text-gray-200">
//                           {meet.meet_info?.name || 'Unnamed Meet'}
//                         </td>
//                         <td className="py-3 px-4 text-sm text-gray-200">
//                           {formatDate(meet.meet_info?.date)}
//                         </td>
//                         <td className="py-3 px-4 text-sm text-gray-200">
//                           {meet.stats?.total_athletes || 0}
//                         </td>
//                         <td className="py-3 px-4 text-right">
//                           <Button 
//                             variant="ghost" 
//                             size="icon"
//                             className="hover:bg-red-900/20 text-red-400"
//                             onClick={() => handleDeleteMeet(meet.id)}
//                             disabled={deleteInProgress !== null}
//                           >
//                             {deleteInProgress === meet.id ? (
//                               <Loader className="h-4 w-4 animate-spin" />
//                             ) : (
//                               <Trash2 className="h-4 w-4" />
//                             )}
//                           </Button>
//                         </td>
//                       </tr>
//                     ))
//                   )}
//                 </tbody>
//               </table>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default AdminPortal;