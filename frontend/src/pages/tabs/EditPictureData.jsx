import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, AlertCircle, Edit2, Save, X, Plus, Trash2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

const EditPictureDataTab = ({ eventData }) => {
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingState, setEditingState] = useState({});
  const [isSaving, setIsSaving] = useState({});
  const [addingBib, setAddingBib] = useState({});
  const [newBibData, setNewBibData] = useState({});

  useEffect(() => {
    if (eventData?.id) {
      fetchPhotosAndMetadata();
    }
  }, [eventData?.id]);

  const fetchPhotosAndMetadata = async () => {
    try {
      console.log('Fetching photos and metadata for event:', eventData.id);
      
      const photosResponse = await fetch(`http://localhost:3001/api/meet/${eventData.id}/photos`);
      if (!photosResponse.ok) {
        throw new Error('Failed to fetch photos');
      }
      const photosData = await photosResponse.json();
      
      const metadataResponse = await fetch(`http://localhost:3001/api/metadata/${eventData.id}`);
      const metadataData = await metadataResponse.json();

      const combinedData = photosData.map(photo => {
        const metadata = metadataData.data?.find(m => m.image_name === photo.filename);
        return {
          ...photo,
          metadata: metadata || {
            detections: [],
            processed: false,
            image_name: photo.filename,
            id: photo.id
          }
        };
      });

      setPhotos(combinedData);
      
    } catch (err) {
      console.error('Error fetching data:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };





  const deletePhoto = async (photoIndex) => {
    const photo = photos[photoIndex];
  
    if (!window.confirm('Are you sure you want to delete this photo? This will also remove it from all athlete records.')) {
      return;
    }
  
    try {
      setIsSaving(prev => ({ ...prev, [photoIndex]: true }));
  
      // Make sure we have the correct IDs and paths
      console.log('Deleting photo:', {
        id: photo.id,
        meetId: eventData.id,
        storagePath: photo.storage_path,
        metadata: photo.metadata
      });
  
      // First, delete the photo's metadata and clean up athlete references
      const response = await fetch(
        `http://localhost:3001/api/metadata/${eventData.id}/${photo.id}`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            storagePath: photo.storage_path,
            photoId: photo.id,  // Include photo ID for athlete cleanup
            // Include any other metadata needed for cleanup
            detections: photo.metadata?.detections || []
          })
        }
      );
  
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete photo');
      }
  
      // Update local state
      setPhotos(prev => prev.filter((_, idx) => idx !== photoIndex));
      console.log('Successfully deleted photo and cleaned up references');
  
    } catch (err) {
      console.error('Error deleting photo:', err);
      setError(`Failed to delete photo: ${err.message}`);
    } finally {
      setIsSaving(prev => {
        const newState = { ...prev };
        delete newState[photoIndex];
        return newState;
      });
    }
  };
  

  






  const startEditing = (photoIndex, detectionIndex) => {
    setEditingState(prev => ({
      ...prev,
      [`${photoIndex}-${detectionIndex}`]: {
        bib_number: photos[photoIndex].metadata.detections[detectionIndex].bib_number,
        confidence: photos[photoIndex].metadata.detections[detectionIndex].confidence
      }
    }));
  };

  const handleEditChange = (photoIndex, detectionIndex, field, value) => {
    setEditingState(prev => ({
      ...prev,
      [`${photoIndex}-${detectionIndex}`]: {
        ...prev[`${photoIndex}-${detectionIndex}`],
        [field]: field === 'confidence' ? parseFloat(value) : value
      }
    }));
  };

  const cancelEdit = (photoIndex, detectionIndex) => {
    setEditingState(prev => {
      const newState = { ...prev };
      delete newState[`${photoIndex}-${detectionIndex}`];
      return newState;
    });
  };


  const saveEdit = async (photoIndex, detectionIndex) => {
    const photo = photos[photoIndex];
    const editKey = `${photoIndex}-${detectionIndex}`;
    const editData = editingState[editKey];
  
    if (!editData) return;
  
    try {
      setIsSaving(prev => ({ ...prev, [editKey]: true }));
  
      const updatedMetadata = {
        ...photo.metadata,
        detections: photo.metadata.detections.map((detection, idx) => 
          idx === detectionIndex ? {
            ...detection,
            bib_number: editData.bib_number,
            confidence: editData.confidence
          } : detection
        )
      };
  
      // Use the photo's ID from metadata consistently
      const response = await fetch(
        `http://localhost:3001/api/metadata/${eventData.id}/${photo.id}`, // Use photo.id instead of metadata.id
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...updatedMetadata,
            storage_path: photo.storage_path // Preserve storage path
          })
        }
      );
  
      if (!response.ok) {
        throw new Error('Failed to update metadata');
      }
  
      setPhotos(prev => prev.map((p, idx) => 
        idx === photoIndex ? {
          ...p,
          metadata: updatedMetadata
        } : p
      ));
  
      cancelEdit(photoIndex, detectionIndex);
  
    } catch (err) {
      console.error('Error saving metadata:', err);
      setError(`Failed to save changes: ${err.message}`);
    } finally {
      setIsSaving(prev => {
        const newState = { ...prev };
        delete newState[editKey];
        return newState;
      });
    }
  };
  
  const startAddingBib = (photoIndex) => {
    setAddingBib(prev => ({
      ...prev,
      [photoIndex]: true
    }));
    setNewBibData(prev => ({
      ...prev,
      [photoIndex]: {
        bib_number: '',
        confidence: 1.0
      }
    }));
  };

  const handleNewBibChange = (photoIndex, field, value) => {
    setNewBibData(prev => ({
      ...prev,
      [photoIndex]: {
        ...prev[photoIndex],
        [field]: field === 'confidence' ? parseFloat(value) : value
      }
    }));
  };

  const cancelAddBib = (photoIndex) => {
    setAddingBib(prev => {
      const newState = { ...prev };
      delete newState[photoIndex];
      return newState;
    });
    setNewBibData(prev => {
      const newState = { ...prev };
      delete newState[photoIndex];
      return newState;
    });
  };


// Update saveNewBib function as well
const saveNewBib = async (photoIndex) => {
  const photo = photos[photoIndex];
  const newBib = newBibData[photoIndex];

  if (!newBib?.bib_number) return;

  try {
    setIsSaving(prev => ({ ...prev, [photoIndex]: true }));

    const updatedMetadata = {
      image_name: photo.filename,
      storage_path: photo.storage_path, // Include storage path
      processed: true,
      detected_at: new Date().toISOString(),
      detections: [{
        bib_number: newBib.bib_number,
        confidence: newBib.confidence || 1.0
      }]
    };

    // Use photo.id consistently for the endpoint
    const response = await fetch(
      `http://localhost:3001/api/metadata/${eventData.id}/${photo.id}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedMetadata)
      }
    );

    if (!response.ok) {
      throw new Error('Failed to update metadata');
    }

    setPhotos(prev => prev.map((p, idx) => 
      idx === photoIndex ? {
        ...p,
        metadata: updatedMetadata
      } : p
    ));

    cancelAddBib(photoIndex);

  } catch (err) {
    console.error('Error saving new bib:', err);
    setError(`Failed to save new bib: ${err.message}`);
  } finally {
    setIsSaving(prev => {
      const newState = { ...prev };
      delete newState[photoIndex];
      return newState;
    });
  }
};
  
  const deleteDetection = async (photoIndex, detectionIndex) => {
    const photo = photos[photoIndex];
    const editKey = `${photoIndex}-${detectionIndex}`;

    try {
      setIsSaving(prev => ({ ...prev, [editKey]: true }));

      // Create updated metadata without the deleted detection
      const updatedMetadata = {
        ...photo.metadata,
        detections: photo.metadata.detections.filter((_, idx) => idx !== detectionIndex)
      };

      // Update processed status if no detections remain
      if (updatedMetadata.detections.length === 0) {
        updatedMetadata.processed = false;
        updatedMetadata.detected_at = null;
      }

      const response = await fetch(
        `http://localhost:3001/api/metadata/${eventData.id}/${photo.metadata.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updatedMetadata)
        }
      );

      if (!response.ok) {
        throw new Error('Failed to delete detection');
      }

      // Update local state
      setPhotos(prev => prev.map((p, idx) => 
        idx === photoIndex ? {
          ...p,
          metadata: updatedMetadata
        } : p
      ));

    } catch (err) {
      console.error('Error deleting detection:', err);
      setError(`Failed to delete detection: ${err.message}`);
    } finally {
      setIsSaving(prev => {
        const newState = { ...prev };
        delete newState[editKey];
        return newState;
      });
    }
  };

  const clearAllDetections = async (photoIndex) => {
    const photo = photos[photoIndex];

    try {
      setIsSaving(prev => ({ ...prev, [photoIndex]: true }));

      const updatedMetadata = {
        ...photo.metadata,
        detections: [],
        processed: false,
        detected_at: null
      };

      const response = await fetch(
        `http://localhost:3001/api/metadata/${eventData.id}/${photo.metadata.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updatedMetadata)
        }
      );

      if (!response.ok) {
        throw new Error('Failed to clear detections');
      }

      setPhotos(prev => prev.map((p, idx) => 
        idx === photoIndex ? {
          ...p,
          metadata: updatedMetadata
        } : p
      ));

    } catch (err) {
      console.error('Error clearing detections:', err);
      setError(`Failed to clear detections: ${err.message}`);
    } finally {
      setIsSaving(prev => {
        const newState = { ...prev };
        delete newState[photoIndex];
        return newState;
      });
    }
  };



  





    if (error) {
      return (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Error loading data: {error}
          </AlertDescription>
        </Alert>
      );
    }

    return (
      <div className="space-y-6">
        <Card className="bg-gradient-to-br from-gray-900/90 to-gray-800/90 backdrop-blur-sm border border-gray-800/50">
          <CardHeader className="border-b border-gray-800/50">
            <CardTitle className="text-xl font-bold text-white tracking-tight">
              Race Photos & Bib Detection
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-6">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-16">
                <Loader2 className="w-10 h-10 animate-spin text-blue-500 mb-4" />
                <p className="text-gray-400 font-medium">Loading photos...</p>
              </div>
            ) : photos.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-gray-400">No photos available</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {photos.map((photo, photoIndex) => (
                  <Card key={photoIndex} className="relative overflow-hidden bg-gradient-to-br from-gray-800/90 to-gray-900/90 border-gray-700/50 hover:border-blue-500/50 transition-all duration-300 group">
                    <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-transparent to-transparent opacity-80 z-10" />
                    
                    <CardContent className="p-5 relative z-20">
                      {/* Delete Button */}
                      <div className="absolute top-2 right-2 z-30">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deletePhoto(photoIndex)}
                          disabled={isSaving[photoIndex]}
                          className="bg-red-600/20 border-red-500/50 hover:bg-red-500 hover:text-white transition-colors"
                        >
                          {isSaving[photoIndex] ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </Button>
                      </div>

                      {/* Image Container */}
                      <div className="relative mb-5 rounded-lg overflow-hidden bg-gray-900/50 border border-gray-700/50">
                        <div className="relative pt-[75%]">
                          <img
                            src={photo.url}
                            alt={photo.filename}
                            className="absolute inset-0 w-full h-full object-contain bg-black/50"
                          />
                        </div>
                      </div>

                      <div className="space-y-5">
                        {/* Image Details */}
                        <div>
                          <h3 className="font-bold text-white text-lg mb-2 flex items-center">
                            <div className="w-1 h-6 bg-blue-500 mr-2" />
                            Image Details
                          </h3>
                          <div className="bg-black/30 rounded-lg p-3 space-y-1.5 border border-gray-800">
                            <p className="text-sm text-gray-300">
                              <span className="text-gray-500 font-medium">Filename:</span> {photo.filename}
                            </p>
                            <p className="text-sm text-gray-300">
                              <span className="text-gray-500 font-medium">Uploaded:</span> {new Date(photo.uploaded_at).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {/* Detection Info */}
                        <div>
                          <div className="flex justify-between items-center mb-3">
                            <h4 className="font-bold text-white text-lg flex items-center">
                              <div className="w-1 h-6 bg-blue-500 mr-2" />
                              Bib Detection
                            </h4>
                            <div className="flex gap-2">
                              {photo.metadata.detections?.length > 0 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => clearAllDetections(photoIndex)}
                                  disabled={isSaving[photoIndex]}
                                  className="bg-red-600/20 border-red-500/50 hover:bg-red-500 hover:text-white transition-colors"
                                >
                                  {isSaving[photoIndex] ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                                  ) : (
                                    <X className="w-4 h-4 mr-1.5" />
                                  )}
                                  Clear All
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => startAddingBib(photoIndex)}
                                disabled={addingBib[photoIndex]}
                                className="bg-blue-600/20 border-blue-500/50 hover:bg-blue-500 hover:text-white transition-colors"
                              >
                                <Plus className="w-4 h-4 mr-1.5" />
                                Add Bib
                              </Button>
                            </div>
                          </div>
                          
                          <div className="space-y-3">
                            {/* Status Info */}
                            <div className="bg-black/30 rounded-lg p-3 border border-gray-800">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-gray-500 font-medium text-sm">Status</span>
                                <span className={`text-sm px-2 py-0.5 rounded ${
                                  photo.metadata.processed 
                                    ? 'bg-green-500/20 text-green-400 border border-green-500/30' 
                                    : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                                }`}>
                                  {photo.metadata.processed ? 'Processed' : 'Pending'}
                                </span>
                              </div>
                              {photo.metadata.detected_at && (
                                <div className="flex items-center justify-between">
                                  <span className="text-gray-500 font-medium text-sm">Detected</span>
                                  <span className="text-sm text-gray-300">
                                    {new Date(photo.metadata.detected_at).toLocaleString()}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Add Bib Form */}
                            {addingBib[photoIndex] && (
                              <div className="bg-blue-900/20 border border-blue-500/30 p-4 rounded-lg">
                                <div className="space-y-3">
                                  <div>
                                    <label className="text-xs font-medium text-blue-200">New Bib Number</label>
                                    <Input
                                      value={newBibData[photoIndex]?.bib_number || ''}
                                      onChange={(e) => handleNewBibChange(photoIndex, 'bib_number', e.target.value)}
                                      className="mt-1.5 bg-black/30 border-gray-700 focus:border-blue-500"
                                      placeholder="Enter bib number"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs font-medium text-blue-200">Confidence</label>
                                    <Input
                                      type="number"
                                      min="0"
                                      max="1"
                                      step="0.01"
                                      value={newBibData[photoIndex]?.confidence || 1}
                                      onChange={(e) => handleNewBibChange(photoIndex, 'confidence', e.target.value)}
                                      className="mt-1.5 bg-black/30 border-gray-700 focus:border-blue-500"
                                    />
                                  </div>
                                  <div className="flex gap-2 pt-1">
                                    <Button
                                      size="sm"
                                      onClick={() => saveNewBib(photoIndex)}
                                      disabled={isSaving[photoIndex]}
                                      className="bg-blue-600 hover:bg-blue-500"
                                    >
                                      {isSaving[photoIndex] ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <Save className="w-4 h-4" />
                                      )}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => cancelAddBib(photoIndex)}
                                      disabled={isSaving[photoIndex]}
                                      className="border-gray-600 hover:bg-gray-800"
                                    >
                                      <X className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Detections List */}
                            {photo.metadata.detections?.map((detection, detectionIndex) => {
                              const isEditing = editingState[`${photoIndex}-${detectionIndex}`];
                              const isSavingThis = isSaving[`${photoIndex}-${detectionIndex}`];

                              return (
                                <div 
                                  key={detectionIndex} 
                                  className={`
                                    rounded-lg p-4 transition-all duration-200
                                    ${isEditing 
                                      ? 'bg-blue-900/20 border border-blue-500/30' 
                                      : 'bg-black/30 border border-gray-800 hover:border-blue-500/30 hover:bg-blue-900/10'}
                                  `}
                                >
                                  {isEditing ? (
                                    <div className="space-y-3">
                                      <div>
                                        <label className="text-xs font-medium text-gray-400">Bib Number</label>
                                        <Input
                                          value={isEditing.bib_number}
                                          onChange={(e) => handleEditChange(photoIndex, detectionIndex, 'bib_number', e.target.value)}
                                          className="mt-1.5 bg-black/30 border-gray-700"
                                        />
                                      </div>
                                      <div>
                                        <label className="text-xs font-medium text-gray-400">Confidence</label>
                                        <Input
                                          type="number"
                                          min="0"
                                          max="1"
                                          step="0.01"
                                          value={isEditing.confidence}
                                          onChange={(e) => handleEditChange(photoIndex, detectionIndex, 'confidence', e.target.value)}
                                          className="mt-1.5 bg-black/30 border-gray-700"
                                        />
                                      </div>
                                      <div className="flex gap-2 pt-1">
                                        <Button
                                          size="sm"
                                          onClick={() => saveEdit(photoIndex, detectionIndex)}
                                          disabled={isSavingThis}
                                          className="bg-blue-600 hover:bg-blue-500"
                                        >
                                          {isSavingThis ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                          ) : (
                                            <Save className="w-4 h-4" />
                                          )}
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => cancelEdit(photoIndex, detectionIndex)}
                                          disabled={isSavingThis}
                                          className="border-gray-600 hover:bg-gray-800"
                                        >
                                          <X className="w-4 h-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <div className="flex items-baseline gap-2">
                                          <span className="text-white font-bold text-2xl">#{detection.bib_number}</span>
                                          <span className="text-gray-400 text-sm">
                                            {(detection.confidence * 100).toFixed(0)}% confidence
                                          </span>
                                        </div>
                                      </div>
                                      <div className="flex gap-1">
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => startEditing(photoIndex, detectionIndex)}
                                          className="hover:bg-blue-500/20"
                                        >
                                          <Edit2 className="w-4 h-4" />
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => deleteDetection(photoIndex, detectionIndex)}
                                          className="hover:bg-red-500/20 text-red-400 hover:text-red-300"
                                        >
                                          <X className="w-4 h-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="text-sm text-gray-500">
          Debug Info:
          <pre className="mt-2 p-4 bg-gray-800/50 rounded-lg overflow-auto font-mono text-xs">
            {JSON.stringify({
              eventId: eventData?.id,
              photoCount: photos.length,
              photosWithMetadata: photos.filter(p => p.metadata).length,
              currentlyEditing: Object.keys(editingState).length > 0 ? editingState : 'none',
              currentlyAddingBib: Object.keys(addingBib).length > 0 ? addingBib : 'none'
            }, null, 2)}
          </pre>
        </div>
      </div>
    );
  };

export default EditPictureDataTab;