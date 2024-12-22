// import React, { useState, useEffect } from 'react';
// import AthleteSearch from '../AthleteSearch';
// import MobilePhotoSearch from './MobilePhotoSearch';
// import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
// import { X } from 'lucide-react';

// const ResponsivePhotoSearch = () => {
//   const [isMobile, setIsMobile] = useState(false);
//   const [showAlert, setShowAlert] = useState(true);

//   useEffect(() => {
//     // Function to check if viewport is mobile width
//     const checkMobile = () => {
//       const mobile = window.innerWidth < 768;
//       setIsMobile(mobile);
//       // Reset alert visibility when switching between mobile and desktop
//       setShowAlert(mobile);
//     };

//     // Check initially
//     checkMobile();

//     // Add resize listener
//     window.addEventListener('resize', checkMobile);

//     // Cleanup
//     return () => window.removeEventListener('resize', checkMobile);
//   }, []);

//   return (
//     <>
//       {isMobile && showAlert && (
//         <div className="fixed top-0 left-0 right-0 z-50 p-4">
//           <Alert className="bg-gray-900 border border-gray-800 text-white">
//             <AlertTitle className="text-lg font-semibold flex items-center justify-between">
//               Mobile Version
//               <button 
//                 onClick={() => setShowAlert(false)}
//                 className="p-1 hover:bg-gray-800 rounded-full"
//               >
//                 <X className="h-4 w-4" />
//               </button>
//             </AlertTitle>
//             <AlertDescription className="text-gray-300">
//               You're viewing the mobile-optimized version of our photo search. For the best experience, please ensure you're in portrait mode.
//             </AlertDescription>
//           </Alert>
//         </div>
//       )}
//       {isMobile ? <MobilePhotoSearch /> : <AthleteSearch />}
//     </>
//   );
// };

// export default ResponsivePhotoSearch;