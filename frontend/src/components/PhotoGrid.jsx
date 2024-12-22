import React, { useState } from 'react';
import { ImageOff, ZoomIn, ChevronRight, Camera, ChevronLeft } from 'lucide-react';
import PhotoModal from './PhotoModal';

const PhotoGrid = ({ 
  photos, 
  meetName, 
  athleteName,
  hideNames = false,
  onAthleteSelect,
  teamName = ''
}) => {
  const [failedImages, setFailedImages] = useState(new Set());
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const photosPerPage = 12;

  const indexOfLastPhoto = currentPage * photosPerPage;
  const indexOfFirstPhoto = indexOfLastPhoto - photosPerPage;
  const currentPhotos = photos.slice(indexOfFirstPhoto, indexOfLastPhoto);
  const totalPages = Math.ceil(photos.length / photosPerPage);

  const handleAthleteClick = (athlete) => {
    if (onAthleteSelect) {
      onAthleteSelect(athlete, teamName);
    }
  };

  // Calculate visible page numbers for pagination
  const getVisiblePages = () => {
    const delta = 1; // Number of pages to show before and after current page
    const range = [];
    for (
      let i = Math.max(1, currentPage - delta);
      i <= Math.min(totalPages, currentPage + delta);
      i++
    ) {
      range.push(i);
    }
    return range;
  };

  return (
    <div className="space-y-3 sm:space-y-8 px-1 sm:px-0">
      {/* Enhanced Grid Layout */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-6">
        {currentPhotos.map((photo, photoIndex) => {
          const hasError = failedImages.has(photoIndex);
          return (
            <div
              key={photoIndex}
              className="group relative bg-gradient-to-b from-gray-900 to-gray-950 rounded-lg sm:rounded-2xl transition-all duration-500 hover:scale-[1.02]"
            >
              {/* Glass Border - Simplified for mobile */}
              <div className="absolute inset-px rounded-lg sm:rounded-2xl overflow-hidden backdrop-blur-xl">
                <div className="absolute inset-0 rounded-lg sm:rounded-2xl bg-gradient-to-b from-white/[0.03] to-transparent" />
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-red-500/50 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-red-500/30 to-transparent" />
              </div>

              {/* Mobile-optimized ID Badge */}
              <div className="absolute top-1 right-1 sm:top-3 sm:right-3 bg-black/30 backdrop-blur-md border border-red-500/20 px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-mono text-red-500 tracking-wider z-10 shadow-lg">
                <span className="relative">#{String(photoIndex + 1).padStart(3, '0')}</span>
              </div>

              {/* Photo Section - Optimized for mobile */}
              <div
                className="relative cursor-pointer group/photo"
                onClick={() => setSelectedPhoto(photo)}
              >
                {photo.url && !hasError ? (
                  <div className="relative aspect-4/3">
                    <img
                      src={photo.url}
                      alt={`Photo at ${meetName}`}
                      className="w-full h-full object-cover rounded-t-xl sm:rounded-t-2xl"
                      onError={() => setFailedImages(prev => new Set([...prev, photoIndex]))}
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-transparent to-transparent opacity-90" />
                    
                    {/* Mobile-friendly hover overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover/photo:bg-black/20 transition-colors duration-300">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="bg-black/30 backdrop-blur-md border border-white/10 p-3 sm:p-4 rounded-full scale-0 opacity-0 group-hover/photo:scale-100 group-hover/photo:opacity-100 transition-all duration-300 shadow-2xl">
                          <ZoomIn className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-4/3 flex items-center justify-center bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-t-xl sm:rounded-t-2xl border-b border-red-500/10">
                    <Camera className="w-8 h-8 sm:w-10 sm:h-10 text-gray-700" />
                  </div>
                )}
              </div>

              {/* Info Section - Mobile optimized */}
              <div className="relative p-2 sm:p-4">
                {/* Team Name */}
                <div className="flex items-center gap-1 sm:gap-2 mb-1.5 sm:mb-3">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-red-500/30 to-transparent" />
                  <div className="text-red-500 text-[10px] sm:text-xs font-bold tracking-widest px-1 sm:px-2">
                    {(teamName || meetName).toUpperCase()}
                  </div>
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-red-500/30 to-transparent" />
                </div>

                {/* Athletes Names - Mobile optimized */}
                {photo.athletes && !hideNames && (
                  <div className="space-y-0.5 sm:space-y-1">
                    {photo.athletes.map((athlete, idx) => (
                      <div 
                        key={idx}
                        className="group/name cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAthleteClick(athlete);
                        }}
                      >
                        <div className="flex items-center justify-between hover:bg-white/5 px-1.5 sm:px-3 py-1 sm:py-2 rounded-md sm:rounded-xl transition-all duration-200 border border-transparent hover:border-red-500/20">
                          <div className="flex items-baseline gap-1 sm:gap-2">
                            <div className="text-gray-100 text-xs sm:text-base font-bold tracking-wide">
                              {athlete.last_name.toUpperCase()}
                            </div>
                            <div className="text-gray-400 text-[10px] sm:text-sm tracking-wide">
                              {athlete.first_name.toUpperCase()}
                            </div>
                          </div>
                          <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 text-red-500 opacity-0 -translate-x-2 group-hover/name:opacity-100 group-hover/name:translate-x-0 transition-all duration-200" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile-optimized Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 sm:gap-3 mt-6 sm:mt-8">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="p-2 sm:px-6 sm:h-12 bg-gray-900 text-white hover:text-red-500 disabled:opacity-50 disabled:hover:bg-gray-900 disabled:cursor-not-allowed transition-all duration-200 font-medium tracking-wider text-xs sm:text-sm rounded-lg sm:rounded-xl border border-red-500/20"
          >
            <ChevronLeft className="w-5 h-5 sm:hidden" />
            <span className="relative hidden sm:inline">PREV</span>
          </button>
          
          {/* Simplified mobile pagination */}
          <div className="flex gap-1.5 sm:gap-2">
            {getVisiblePages().map(pageNumber => (
              <button
                key={pageNumber}
                onClick={() => setCurrentPage(pageNumber)}
                className={`w-8 h-8 sm:w-12 sm:h-12 flex items-center justify-center transition-all duration-200 font-bold rounded-lg sm:rounded-xl border text-sm ${
                  currentPage === pageNumber
                    ? 'bg-red-500 border-red-500 text-white hover:bg-red-600'
                    : 'bg-gray-900 border-red-500/20 text-white hover:bg-red-500/10 hover:border-red-500/50'
                }`}
              >
                <span className="relative font-mono">{pageNumber}</span>
              </button>
            ))}
          </div>

          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="p-2 sm:px-6 sm:h-12 bg-gray-900 text-white hover:text-red-500 disabled:opacity-50 disabled:hover:bg-gray-900 disabled:cursor-not-allowed transition-all duration-200 font-medium tracking-wider text-xs sm:text-sm rounded-lg sm:rounded-xl border border-red-500/20"
          >
            <ChevronRight className="w-5 h-5 sm:hidden" />
            <span className="relative hidden sm:inline">NEXT</span>
          </button>
        </div>
      )}

      <PhotoModal
        isOpen={!!selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        photo={selectedPhoto}
        athleteName={athleteName}
        meetName={meetName}
        teamName={teamName}
        onAthleteClick={handleAthleteClick}
        athletes={selectedPhoto?.athletes || (athleteName ? [{
          first_name: athleteName.split(' ')[0],
          last_name: athleteName.split(' ').slice(1).join(' ')
        }] : [])}
      />
    </div>
  );
};

export default PhotoGrid;