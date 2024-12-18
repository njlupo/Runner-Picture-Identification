import React, { useState } from 'react';
import { ImageOff, ZoomIn, ChevronRight, Camera } from 'lucide-react';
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

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {currentPhotos.map((photo, photoIndex) => {
          const hasError = failedImages.has(photoIndex);
          return (
            <div
              key={photoIndex}
              className="group relative bg-gradient-to-b from-gray-900 to-gray-950 rounded-2xl transition-all duration-500 hover:scale-[1.02]"
            >
              {/* Enhanced Glass Border Effect */}
              <div className="absolute inset-px rounded-2xl overflow-hidden backdrop-blur-xl">
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-white/[0.03] to-transparent" />
                <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-red-500/50 to-transparent" />
                <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-red-500/30 to-transparent" />
                <div className="absolute left-0 top-0 h-full w-[1px] bg-gradient-to-b from-red-500/50 via-red-500/20 to-transparent" />
                <div className="absolute right-0 top-0 h-full w-[1px] bg-gradient-to-b from-red-500/50 via-red-500/20 to-transparent" />
              </div>

              {/* ID Badge */}
              <div className="absolute top-3 right-3 bg-black/30 backdrop-blur-md border border-red-500/20 px-3 py-1 rounded-full text-xs font-mono text-red-500 tracking-wider z-10 shadow-lg">
                <div className="absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/5 to-red-500/0 rounded-full" />
                <span className="relative">#{String(photoIndex + 1).padStart(3, '0')}</span>
              </div>

              {/* Photo Section */}
              <div
                className="relative cursor-pointer group/photo"
                onClick={() => setSelectedPhoto(photo)}
              >
                {photo.url && !hasError ? (
                  
                  <div className="relative aspect-4/3">
                    <img
                      src={photo.url}
                      alt={`Photo at ${meetName}`}
                      className="w-full h-full object-cover rounded-t-2xl"
                      onError={() => setFailedImages(prev => new Set([...prev, photoIndex]))}
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-transparent to-transparent opacity-90" />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-transparent opacity-60" />
                    
                    {/* Enhanced Hover Overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover/photo:bg-black/20 transition-colors duration-300">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="bg-black/30 backdrop-blur-md border border-white/10 p-4 rounded-full scale-0 opacity-0 group-hover/photo:scale-100 group-hover/photo:opacity-100 transition-all duration-300 shadow-2xl">
                          <ZoomIn className="w-6 h-6 text-white" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-4/3 flex items-center justify-center bg-gradient-to-b from-gray-800/50 to-gray-900/50 rounded-t-2xl border-b border-red-500/10">
                    <Camera className="w-10 h-10 text-gray-700" />
                  </div>
                )}
              </div>

              {/* Info Section */}
              <div className="relative p-4">
                {/* Team Name */}
                <div className="flex items-center gap-2 mb-3">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-red-500/30 to-transparent" />
                  <div className="text-red-500 text-xs font-bold tracking-widest px-2">
                    {(teamName || meetName).toUpperCase()}
                  </div>
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-red-500/30 to-transparent" />
                </div>

                {/* Athletes Names */}
                {photo.athletes && !hideNames && (
                  <div className="space-y-1">
                    {photo.athletes.map((athlete, idx) => (
                      <div 
                        key={idx}
                        className="group/name cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAthleteClick(athlete);
                        }}
                      >
                        <div className="flex items-center justify-between hover:bg-white/5 px-3 py-2 rounded-xl transition-all duration-200 border border-transparent hover:border-red-500/20">
                          <div className="flex items-baseline gap-2">
                            <div className="text-gray-100 font-bold tracking-wide">
                              {athlete.last_name.toUpperCase()}
                            </div>
                            <div className="text-gray-400 text-sm tracking-wide">
                              {athlete.first_name.toUpperCase()}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-red-500 opacity-0 -translate-x-2 group-hover/name:opacity-100 group-hover/name:translate-x-0 transition-all duration-200" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Card Glow Effect */}
              <div className="absolute -inset-[1px] bg-gradient-to-t from-red-500/0 via-red-500/0 to-red-500/0 rounded-2xl opacity-0 group-hover:opacity-100 blur-xl transition-all duration-500 -z-10" />
            </div>
          );
        })}
      </div>

      {/* Enhanced Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-3 mt-8">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="px-6 h-12 bg-gray-900 text-white hover:text-red-500 disabled:opacity-50 disabled:hover:bg-gray-900 disabled:cursor-not-allowed transition-all duration-200 font-medium tracking-wider text-sm rounded-xl relative overflow-hidden group border border-red-500/20"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/5 to-red-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
            <span className="relative">PREV</span>
          </button>
          
          <div className="flex gap-2">
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const pageNumber = i + 1;
              return (
                <button
                  key={pageNumber}
                  onClick={() => setCurrentPage(pageNumber)}
                  className={`w-12 h-12 flex items-center justify-center transition-all duration-200 font-bold rounded-xl border ${
                    currentPage === pageNumber
                      ? 'bg-red-500 border-red-500 text-white hover:bg-red-600'
                      : 'bg-gray-900 border-red-500/20 text-white hover:bg-red-500/10 hover:border-red-500/50'
                  }`}
                >
                  <span className="relative font-mono">{pageNumber}</span>
                </button>
              );
            })}
            {totalPages > 5 && <span className="px-2 text-red-500">...</span>}
          </div>

          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="px-6 h-12 bg-gray-900 text-white hover:text-red-500 disabled:opacity-50 disabled:hover:bg-gray-900 disabled:cursor-not-allowed transition-all duration-200 font-medium tracking-wider text-sm rounded-xl relative overflow-hidden group border border-red-500/20"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/5 to-red-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
            <span className="relative">NEXT</span>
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