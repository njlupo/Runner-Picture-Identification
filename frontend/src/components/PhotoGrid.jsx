import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import PhotoModal from './PhotoModal';
import TeamPhotoModal from './TeamPhotoModal';

const PhotoGrid = ({ 
  photos, 
  meetName, 
  athleteName,
  hideNames = false,
  onAthleteSelect,
  teamName = '' // Add default value
}) => {
  const [failedImages, setFailedImages] = useState(new Set());
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const photosPerPage = 15;

  // Pagination calculations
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
        {currentPhotos.map((photo, photoIndex) => {
          const hasError = failedImages.has(photoIndex);
          return (
            <div
              key={photoIndex}
              className="group flex flex-col bg-[#1a1f2c] rounded-sm overflow-hidden transform transition-all duration-200 hover:-translate-y-1 hover:shadow-xl"
            >
              <div
                className="aspect-[4/3] relative cursor-pointer"
                onClick={() => setSelectedPhoto(photo)}
              >
                {photo.url && !hasError ? (
                  <img
                    src={photo.url}
                    alt={`Photo at ${meetName}`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    onError={() => setFailedImages(prev => new Set([...prev, photoIndex]))}
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-900/50">
                    <ImageOff className="w-6 h-6 text-gray-600" />
                  </div>
                )}
              </div>
              {photo.athletes && !hideNames && (
                <div className="p-3 text-sm bg-[#232936] border-t border-gray-700/50">
                  {photo.athletes.map((athlete, idx) => (
                    <div 
                      key={idx} 
                      className="text-gray-200 hover:text-indigo-400 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAthleteClick(athlete);
                      }}
                    >
                      {athlete.first_name} {athlete.last_name}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => (
            <button
              key={i + 1}
              onClick={() => setCurrentPage(i + 1)}
              className={`px-4 py-2 rounded ${
                currentPage === i + 1
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      {/* Inside PhotoGrid, update the PhotoModal rendering */}
{selectedPhoto?.athletes ? (
  <TeamPhotoModal
    isOpen={!!selectedPhoto}
    onClose={() => setSelectedPhoto(null)}
    photo={selectedPhoto}
    onAthleteClick={handleAthleteClick}
    teamName={teamName}
  />
) : (
  <PhotoModal
    isOpen={!!selectedPhoto}
    onClose={() => setSelectedPhoto(null)}
    photo={selectedPhoto}
    athleteName={athleteName}
    meetName={meetName}
    teamName={teamName}
  />
)}
    </div>
  );
};

export default PhotoGrid;