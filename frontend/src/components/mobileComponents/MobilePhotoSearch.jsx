// import React, { useState, useContext } from 'react';
// import { AuthContext } from '../auth/AuthComponents';
// import Header from '../Header';
// import { Card } from '@/components/ui/card';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
// import { Loader2, X, ChevronDown, ChevronUp } from 'lucide-react';
// import PhotoGrid from '../PhotoGrid';
// import YourPhotos from '../YourPhotos';
// import SubscriptionInfo from '../ui/subscription-info';
// import SubscriptionDialog from '../ui/subscription-dialog';
// import TeamBanner from '../profileComponents/teamBanner';
// import AthleteBanner from '../profileComponents/athleteBanner';
// import PhotoSearchTabs from '../ui/photo-search-tabs';

// // Re-using the date formatting functions
// const formatMeetDate = (dateStr) => {
//   if (!dateStr || dateStr.length !== 7) return "";
  
//   const months = [
//     'January', 'February', 'March', 'April', 'May', 'June',
//     'July', 'August', 'September', 'October', 'November', 'December'
//   ];
  
//   const year = dateStr.slice(0, 4);
//   const month = parseInt(dateStr.slice(4, 6)) - 1;
//   const day = parseInt(dateStr.slice(6));
  
//   const getDaySuffix = (d) => {
//     if (d > 3 && d < 21) return 'th';
//     switch (d % 10) {
//       case 1: return 'st';
//       case 2: return 'nd';
//       case 3: return 'rd';
//       default: return 'th';
//     }
//   };
  
//   return `${months[month]} ${day}${getDaySuffix(day)}, ${year}`;
// };

// const MobileSearchForm = ({ type, onSearch, loading }) => {
//   const [searchParams, setSearchParams] = useState({
//     firstName: '',
//     lastName: '',
//     teamName: ''
//   });

//   const handleSubmit = (e) => {
//     e.preventDefault();
//     onSearch({
//       first_name: searchParams.firstName,
//       last_name: searchParams.lastName,
//       team_name: searchParams.teamName
//     });
//   };

//   return (
//     <form onSubmit={handleSubmit} className="w-full px-3">
//       <div className="bg-gray-900/60 backdrop-blur-sm rounded-lg p-4 shadow-lg border border-gray-800/30">
//         <h2 className="text-lg font-bold text-white mb-3 text-center">
//           {type === 'athlete' ? 'Find Athlete Photos' : 'Find Team Photos'}
//         </h2>
//         <div className="space-y-2">
//           {type === 'athlete' && (
//             <>
//               <Input
//                 name="firstName"
//                 value={searchParams.firstName}
//                 onChange={(e) => setSearchParams(prev => ({ ...prev, firstName: e.target.value }))}
//                 placeholder="First Name"
//                 className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 h-10"
//               />
//               <Input
//                 name="lastName"
//                 value={searchParams.lastName}
//                 onChange={(e) => setSearchParams(prev => ({ ...prev, lastName: e.target.value }))}
//                 placeholder="Last Name"
//                 className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 h-10"
//               />
//             </>
//           )}
//           <Input
//             name="teamName"
//             value={searchParams.teamName}
//             onChange={(e) => setSearchParams(prev => ({ ...prev, teamName: e.target.value }))}
//             placeholder="Team Name"
//             className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 h-10"
//           />
//         </div>
//         <Button
//           type="submit"
//           disabled={loading}
//           className="w-full mt-3 bg-indigo-600 hover:bg-indigo-700 text-white h-10 text-sm font-medium"
//         >
//           {loading ? (
//             <div className="flex items-center justify-center">
//               <Loader2 className="w-4 h-4 animate-spin mr-2" />
//               <span>Searching...</span>
//             </div>
//           ) : (
//             `Search ${type === 'athlete' ? 'Athletes' : 'Team'} Photos`
//           )}
//         </Button>
//       </div>
//     </form>
//   );
// };

// const MobileMeetSection = ({ meetData, type, onAthleteSelect, teamName = '' }) => {
//   const [isExpanded, setIsExpanded] = useState(true);

//   return (
//     <div className="bg-[#0e1117] rounded-lg border border-gray-800/50 overflow-hidden mb-3 mx-2">
//       <button 
//         onClick={() => setIsExpanded(!isExpanded)}
//         className="w-full p-2.5 flex items-center justify-between text-left"
//       >
//         <div>
//           <h3 className="text-sm font-medium text-gray-200">
//             {formatMeetDate(meetData.meet_id)}
//           </h3>
//           <span className="text-xs text-gray-400">
//             {meetData.photos?.length || 0} photos
//           </span>
//         </div>
//         {isExpanded ? (
//           <ChevronUp className="w-4 h-4 text-gray-400" />
//         ) : (
//           <ChevronDown className="w-4 h-4 text-gray-400" />
//         )}
//       </button>
//       {isExpanded && (
//         <div className="p-2">
//           <PhotoGrid
//             photos={meetData.photos?.map(photo => ({
//               ...photo,
//               athletes: type === 'athlete' ? [{ 
//                 first_name: meetData.athleteName?.split(' ')[0],
//                 last_name: meetData.athleteName?.split(' ')[1]
//               }] : photo.athletes
//             })) || []}
//             meetName={formatMeetDate(meetData.meet_id)}
//             athleteName={type === 'athlete' ? meetData.athleteName : null}
//             onAthleteSelect={onAthleteSelect}
//             teamName={teamName}
//             isMobile={true}
//           />
//         </div>
//       )}
//     </div>
//   );
// };

// const MobileResultCard = ({ result, onAthleteSelect }) => {
//   const athleteName = `${result.personal_info.first_name} ${result.personal_info.last_name}`;
//   const meetEntries = result.competition_history?.entries?.filter(entry => entry.photos?.length > 0) || [];
  
//   if (meetEntries.length === 0) return null;

//   return (
//     <div className="space-y-3">
//       {meetEntries.map((entry, index) => (
//         <MobileMeetSection
//           key={index}
//           meetData={{
//             ...entry,
//             athleteName
//           }}
//           type="athlete"
//           onAthleteSelect={onAthleteSelect}
//         />
//       ))}
//     </div>
//   );
// };

// const MobilePhotoSearch = () => {
//   const [activeTab, setActiveTab] = useState('athlete');
//   const [results, setResults] = useState([]);
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState('');
//   const [currentTeamName, setCurrentTeamName] = useState('');
//   const [showSubscription, setShowSubscription] = useState(false);
//   const [selectedAthleteId, setSelectedAthleteId] = useState(null);
//   const [selectedAthleteName, setSelectedAthleteName] = useState('');
//   const { user } = useContext(AuthContext);

//   const handleSearch = async (params) => {
//     setLoading(true);
//     setError('');
    
//     if (activeTab === 'team') {
//       setCurrentTeamName(params.team_name);
//     }
    
//     try {
//       const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/athletes/search', {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//           'Accept': 'application/json',
//         },
//         body: JSON.stringify({
//           team_name: params.team_name,
//           first_name: activeTab === 'athlete' ? params.first_name : '',
//           last_name: activeTab === 'athlete' ? params.last_name : ''
//         })
//       });

//       if (!response.ok) throw new Error('Search failed');
//       let data = await response.json();
      
//       if (activeTab === 'team') {
//         // Process team data similar to desktop version
//         const meetPhotos = {};
//         data.forEach(athlete => {
//           athlete.competition_history?.entries?.forEach(entry => {
//             if (!entry.photos?.length) return;
            
//             if (!meetPhotos[entry.meet_id]) {
//               meetPhotos[entry.meet_id] = {
//                 meet_id: entry.meet_id,
//                 photos: []
//               };
//             }
            
//             entry.photos.forEach(photo => {
//               const existingPhoto = meetPhotos[entry.meet_id].photos.find(p => p.url === photo.url);
//               if (existingPhoto) {
//                 existingPhoto.athletes = [...(existingPhoto.athletes || []), {
//                   first_name: athlete.personal_info.first_name,
//                   last_name: athlete.personal_info.last_name
//                 }];
//               } else {
//                 meetPhotos[entry.meet_id].photos.push({
//                   ...photo,
//                   athletes: [{
//                     first_name: athlete.personal_info.first_name,
//                     last_name: athlete.personal_info.last_name
//                   }]
//                 });
//               }
//             });
//           });
//         });
        
//         data = Object.values(meetPhotos);
//       }
      
//       setResults(data);
//     } catch (err) {
//       console.error('Search error:', err);
//       setError(`Failed to search ${activeTab === 'athlete' ? 'athletes' : 'team photos'}. Please try again.`);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleAthleteSelect = async (athlete, teamName = currentTeamName) => {
//     setLoading(true);
//     setError('');
    
//     try {
//       const searchParams = {
//         first_name: athlete.first_name,
//         last_name: athlete.last_name,
//         team_name: teamName
//       };
      
//       const response = await fetch('https://athlete-photo-backend-208677157472.us-central1.run.app/api/athletes/search', {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//           'Accept': 'application/json',
//         },
//         body: JSON.stringify(searchParams)
//       });
  
//       if (!response.ok) throw new Error('Search failed');
//       const data = await response.json();
      
//       setActiveTab('athlete');
//       setResults(data);
//     } catch (err) {
//       setError('Failed to load athlete details. Please try again.');
//     } finally {
//       setLoading(false);
//     }
//   };


//   const getProfilePhoto = (result) => {
//     if (activeTab === 'athlete' && result?.competition_history?.entries) {
//       const firstPhotoEntry = result.competition_history.entries.find(entry => entry.photos?.length > 0);
//       return firstPhotoEntry?.photos[0]?.url;
//     }
//     return null;
//   };

//   const getTeamProfilePhoto = (results) => {
//     if (!results || !results.length) return null;
//     let maxAthletes = 0;
//     let profilePhoto = null;
//     results.forEach(meet => {
//       meet.photos?.forEach(photo => {
//         if (photo.athletes?.length > maxAthletes) {
//           maxAthletes = photo.athletes.length;
//           profilePhoto = photo.url;
//         }
//       });
//     });
//     return profilePhoto;
//   };

//   return (
//     <div className="min-h-screen bg-[#020619]">
//       <Header />
      
//       <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
//         <PhotoSearchTabs 
//           activeTab={activeTab} 
//           onTabChange={setActiveTab}
//           hasUser={!!user}
//         />

//         <div className="relative">
//           <div className={`relative ${((activeTab === 'your-photos' && user) || results.length > 0) ? 'h-[200px]' : 'h-[300px]'} transition-all duration-300`}>
//             <div 
//               className="absolute inset-0 bg-cover bg-center transition-all duration-500"
//               style={{ backgroundImage: `url('/images/track.jpg')` }}
//             />
//             <div className="absolute inset-0 bg-gradient-to-r from-[#020619]/95 via-[#020619]/70 to-transparent" />
            
//             <div className="relative z-10 h-full px-4">
//               {activeTab === 'your-photos' ? (
//                 <YourPhotos showOnlyBanner={true} isMobile={true} />
//               ) : (
//                 <>
//                   {results.length > 0 ? (
//                     <div className="flex items-center h-full relative">
//                       <Button 
//                         onClick={() => {
//                           setResults([]);
//                           setError('');
//                         }}
//                         className="absolute top-2 right-2 p-1.5 bg-gray-800/50 hover:bg-gray-800/70 rounded-full"
//                       >
//                         <X className="h-4 w-4 text-gray-300" />
//                       </Button>
                      
//                       {activeTab === 'athlete' ? (
//                         <AthleteBanner
//                           athlete={results[0]}
//                           getProfilePhoto={getProfilePhoto}
//                           onSubscribe={() => {
//                             setSelectedAthleteId(results[0]?.doc_id);
//                             setSelectedAthleteName(`${results[0]?.personal_info.first_name} ${results[0]?.personal_info.last_name}`);
//                             setShowSubscription(true);
//                           }}
//                           isMobile={true}
//                         />
//                       ) : (
//                         <TeamBanner 
//                           results={results}
//                           currentTeamName={currentTeamName}
//                           getTeamProfilePhoto={getTeamProfilePhoto}
//                           onAthleteSelect={handleAthleteSelect}
//                           isMobile={true}
//                         />
//                       )}
//                     </div>
//                   ) : (
//                     <div className="flex items-center justify-center h-full">
//                       <MobileSearchForm 
//                         type={activeTab} 
//                         onSearch={handleSearch} 
//                         loading={loading}
//                       />
//                     </div>
//                   )}
//                 </>
//               )}
//             </div>
//           </div>
//         </div>

//         {/* Rest of the content remains the same */}
//         <div className="mt-4">
//           {error && (
//             <div className="mx-3 p-2.5 bg-red-900/50 border border-red-700 rounded-lg text-red-200 text-sm mt-3">
//               {error}
//             </div>
//           )}

//           <div className="mt-4">
//             <TabsContent value="athlete">
//               {results?.length > 0 ? (
//                 results.map((result, index) => (
//                   <MobileResultCard 
//                     key={index}
//                     result={result}
//                     onAthleteSelect={handleAthleteSelect}
//                   />
//                 ))
//               ) : (
//                 !loading && <SubscriptionInfo />
//               )}
//             </TabsContent>

//             <TabsContent value="team">
//               {results?.length > 0 ? (
//                 results.map((meet) => (
//                   <MobileMeetSection 
//                     key={meet.meet_id}
//                     meetData={meet}
//                     type="team"
//                     onAthleteSelect={handleAthleteSelect}
//                     teamName={currentTeamName}
//                   />
//                 ))
//               ) : (
//                 !loading && <SubscriptionInfo />
//               )}
//             </TabsContent>

//             <TabsContent value="your-photos">
//               <YourPhotos isMobile={true} />
//             </TabsContent>
//           </div>
//         </div>
//       </Tabs>
//     </div>
//   );
// };

// export default MobilePhotoSearch;