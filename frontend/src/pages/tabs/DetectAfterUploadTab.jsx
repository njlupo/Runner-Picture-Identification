import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ImageIcon, Upload, Loader2, X, CheckCircle2, Edit2, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

const DetectAfterUploadTab = ({ eventData }) => {
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreview, setFilePreview] = useState([]);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editName, setEditName] = useState('');
  const [detectingBibs, setDetectingBibs] = useState(false);
  const [detectionStatus, setDetectionStatus] = useState('');

  useEffect(() => {
    if (eventData?.id) {
      fetchPhotos();
    }
  }, [eventData?.id]);

  const fetchPhotos = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await fetch(`http://localhost:3001/api/meet/${eventData.id}/photos`);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch photos');
      }

      const sortedPhotos = data.sort((a, b) => 
        new Date(b.uploaded_at) - new Date(a.uploaded_at)
      );

      setPhotos(sortedPhotos);
    } catch (err) {
      console.error('Error fetching photos:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;

    setError(null);
    
    const validFiles = [];
    const invalidFiles = [];
    
    files.forEach(file => {
      const isValidType = ['image/jpeg', 'image/png', 'image/gif'].includes(file.type);
      const isValidSize = file.size <= 10 * 1024 * 1024; // 10MB limit
      
      if (isValidType && isValidSize) {
        validFiles.push({
          file,
          customFileName: file.name
        });
      } else {
        invalidFiles.push({
          name: file.name,
          reason: !isValidType ? 'Invalid file type' : 'File size exceeds 10MB'
        });
      }
    });

    if (invalidFiles.length > 0) {
      setError(
        `Some files were not added:\n${invalidFiles
          .map(f => `${f.name} - ${f.reason}`)
          .join('\n')}`
      );
    }

    if (validFiles.length === 0) return;
    
    setSelectedFiles(prevFiles => [...prevFiles, ...validFiles]);
    
    validFiles.forEach(({file}) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFilePreview(prev => [...prev, {
          name: file.name,
          preview: reader.result,
          size: (file.size / 1024 / 1024).toFixed(2)
        }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const startEditing = (index, currentName) => {
    setEditingIndex(index);
    setEditName(currentName);
  };

  const saveFileName = (index) => {
    if (!editName.trim()) return;

    setSelectedFiles(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        customFileName: editName
      };
      return updated;
    });

    setFilePreview(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        name: editName
      };
      return updated;
    });

    setEditingIndex(null);
    setEditName('');
  };

  const handleKeyPress = (e, index) => {
    if (e.key === 'Enter') {
      saveFileName(index);
    }
  };

  const removeSelectedFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    setFilePreview(prev => prev.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
      setEditName('');
    }
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;

    try {
      console.log('Starting upload process...');
      setUploading(true);
      setError(null);
      setUploadStatus('Preparing files for upload...');
      setUploadProgress(0);
      
      const formData = new FormData();
      selectedFiles.forEach(({file, customFileName}) => {
        formData.append('photos', file);
        formData.append('photoNames', customFileName);
      });

      setUploadStatus(`Uploading ${selectedFiles.length} files...`);
      setUploadProgress(50);

      // Upload the photos
      const response = await fetch(`http://localhost:3001/api/meet/${eventData.id}/photos`, {
        method: 'POST',
        body: formData
      });

      const responseText = await response.text();
      console.log('Raw response:', responseText);

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        console.error('Failed to parse response:', e);
        throw new Error('Invalid response from server');
      }

      if (!response.ok) {
        throw new Error(data.error || 'Failed to upload photos');
      }

      console.log('Upload response data:', data);
      setUploadStatus('Upload completed successfully!');
      setUploadProgress(100);

      // Get the IDs and paths of the newly uploaded photos from the response
      const uploadedPhotos = data.uploadedPhotos || [];
      const uploadedPhotoIds = uploadedPhotos.map(photo => photo.id);
      const uploadedPhotoPaths = uploadedPhotos.map(photo => `${eventData.id}/${photo.filename}`);

      console.log('Uploaded photo IDs:', uploadedPhotoIds);
      console.log('Uploaded photo paths:', uploadedPhotoPaths);

      if (uploadedPhotoIds.length === 0 || uploadedPhotoPaths.length === 0) {
        throw new Error('No photos were successfully uploaded');
      }

      // Start bib detection only for the newly uploaded photos
      setDetectingBibs(true);
      setDetectionStatus('Starting bib detection...');

      try {
        const detectionResponse = await fetch(
          `http://localhost:3001/api/meet/${eventData.id}/detect-bibs`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              photoPaths: uploadedPhotoPaths,
              photoIds: uploadedPhotoIds 
            })
          }
        );

        if (!detectionResponse.ok) {
          const errorText = await detectionResponse.text();
          console.error('Detection error response:', errorText);
          let errorMessage = 'Failed to start bib detection';
          try {
            const errorData = JSON.parse(errorText);
            errorMessage = errorData.error || errorData.details || errorMessage;
          } catch (e) {
            errorMessage = errorText || errorMessage;
          }
          throw new Error(errorMessage);
        }

        const detectionData = await detectionResponse.json();
        console.log('Bib detection completed successfully:', detectionData);
        setDetectionStatus('Bib detection completed successfully!');
        
        // Fetch final updated photos
        const finalPhotosResponse = await fetch(`http://localhost:3001/api/meet/${eventData.id}/photos`);
        const finalPhotosData = await finalPhotosResponse.json();
        
        if (finalPhotosResponse.ok) {
          const finalSortedPhotos = finalPhotosData.sort((a, b) => 
            new Date(b.uploaded_at) - new Date(a.uploaded_at)
          );
          setPhotos(finalSortedPhotos);
        }
        
        // Clear upload state after successful completion
        setTimeout(() => {
          setSelectedFiles([]);
          setFilePreview([]);
          setUploadStatus('');
          setUploadProgress(0);
          setDetectionStatus('');
        }, 2000);
        
      } catch (detectionError) {
        console.error('Detection error:', detectionError);
        setError(`Detection error: ${detectionError.message}`);
        throw detectionError;
      }
      
    } catch (err) {
      console.error('Process error:', err);
      setError(err.message);
      setUploadStatus('');
      setUploadProgress(0);
    } finally {
      setUploading(false);
      setDetectingBibs(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
        <CardHeader>
          <div className="flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                Event Photos 
                <span className="text-sm text-gray-400 font-normal">
                  ({photos.length} photos)
                </span>
              </CardTitle>
              <div className="flex gap-2">
                <div className="relative">
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/gif"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    onChange={handleFileSelect}
                    disabled={uploading}
                  />
                  <Button 
                    onClick={selectedFiles.length > 0 ? handleUpload : undefined}
                    disabled={uploading || selectedFiles.length === 0}
                    className={`bg-blue-600 hover:bg-blue-700 transition-colors ${
                      uploadProgress > 0 ? 'relative overflow-hidden' : ''
                    }`}
                  >
                    {uploadProgress > 0 && (
                      <div 
                        className="absolute inset-0 bg-blue-500 opacity-50 transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    )}
                    <div className="relative z-10 flex items-center">
                      {uploading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          {uploadStatus || 'Uploading...'}
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4 mr-2" />
                          {selectedFiles.length > 0 
                            ? `Upload ${selectedFiles.length} Photo${selectedFiles.length > 1 ? 's' : ''}` 
                            : 'Upload Photos'}
                        </>
                      )}
                    </div>
                  </Button>
                </div>
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {error.split('\n').map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </AlertDescription>
              </Alert>
            )}

            {filePreview.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
                {filePreview.map((file, index) => (
                  <div key={index} className="relative group aspect-square">
                    <img
                      src={file.preview}
                      alt={file.name}
                      className="w-full h-full object-cover rounded-lg border border-gray-700"
                    />
                    <button
                      onClick={() => removeSelectedFile(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full 
                               hover:bg-red-600 transition-colors z-10"
                      disabled={uploading}
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <div className="absolute inset-0 bg-black bg-opacity-40 opacity-0 group-hover:opacity-100 
                                  transition-opacity rounded-lg flex flex-col justify-end">
                      <div className="p-2 space-y-1">
                        {editingIndex === index ? (
                          <div className="flex items-center gap-2">
                            <Input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              onKeyPress={(e) => handleKeyPress(e, index)}
                              className="text-xs py-1 h-7"
                              autoFocus
                            />
                            <Button
                              size="sm"
                              onClick={() => saveFileName(index)}
                              className="h-7 w-7 p-0"
                            >
                              <Save className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <p className="text-white text-xs truncate">{file.name}</p>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => startEditing(index, file.name)}
                              className="h-6 w-6 p-0"
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                        <p className="text-gray-300 text-xs">{file.size} MB</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-4" />
              <p className="text-gray-400">Loading photos...</p>
            </div>
          ) : photos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="bg-gray-800/50 rounded-full p-4 mb-4">
                <ImageIcon className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-gray-400 mb-2">No photos available</p>
              <p className="text-gray-500 text-sm">Select some photos to upload</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.map((photo, index) => (
                <div
                  key={photo.id || index}
                  className="group relative aspect-square overflow-hidden rounded-xl bg-gray-800/50"
                >
                  <img
                    src={photo.url}
                    alt={photo.filename || `Photo ${index + 1}`}
                    className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-110"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = ''; 
                      e.target.className = 'hidden';
                      e.target.parentElement.classList.add('flex', 'items-center', 'justify-center');
                      const errorDiv = document.createElement('div');
                      errorDiv.className = 'text-gray-500 text-sm text-center p-4';
                      errorDiv.innerText = 'Failed to load image';
                      e.target.parentElement.appendChild(errorDiv);
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0 
                                opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="absolute bottom-0 left-0 right-0 p-4">
                      <p className="text-white text-sm truncate">
                        {photo.custom_name || photo.filename || `Photo ${index + 1}`}
                      </p>
                      {photo.uploaded_at && (
                        <p className="text-gray-300 text-xs">
                          {new Date(photo.uploaded_at).toLocaleDateString()}
                        </p>
                      )}
                      {photo.detections && photo.detections.length > 0 && (
                        <p className="text-green-400 text-xs mt-1">
                          Bib Numbers: {photo.detections.map(d => d.bib_number).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {(uploadStatus || detectionStatus) && (
        <div className="fixed bottom-4 right-4 bg-gray-900/90 backdrop-blur-sm border border-gray-800 
                      rounded-lg p-4 shadow-xl">
          <div className="flex items-center gap-3">
            {uploading || detectingBibs ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            )}
            <span className="text-sm text-gray-300">{uploadStatus || detectionStatus}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default DetectAfterUploadTab;