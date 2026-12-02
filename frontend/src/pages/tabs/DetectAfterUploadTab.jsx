import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ImageIcon, Upload, Loader2, X, CheckCircle2, Edit2, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { API_URL } from "@/lib/config";
import { apiFetch } from "@/lib/api";

// Constants
const FILE_SIZE_LIMIT = 10 * 1024 * 1024; // 10MB
const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'image/gif'];
const API_BASE_URL = `${API_URL}/api`;

// Extracted Components
const LoadingState = () => (
  <div className="flex flex-col items-center justify-center py-12">
    <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-4" />
    <p className="text-gray-400">Loading photos...</p>
  </div>
);

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <div className="bg-gray-800/50 rounded-full p-4 mb-4">
      <ImageIcon className="w-8 h-8 text-gray-400" />
    </div>
    <p className="text-gray-400 mb-2">No photos available</p>
    <p className="text-gray-500 text-sm">Select some photos to upload</p>
  </div>
);

const StatusNotification = ({ uploadStatus, detectionStatus, uploading, detectingBibs }) => (
  uploadStatus || detectionStatus ? (
    <div className="fixed bottom-4 right-4 bg-gray-900/90 backdrop-blur-sm border border-gray-800 
                  rounded-lg p-4 shadow-xl z-50">
      <div className="flex items-center gap-3">
        {uploading || detectingBibs ? (
          <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-green-500" />
        )}
        <span className="text-sm text-gray-300">{uploadStatus || detectionStatus}</span>
      </div>
    </div>
  ) : null
);

const PhotoPreview = ({ file, index, onRemove, onEdit, isEditing, editName, onEditChange, onSave, uploading }) => (
  <div className="relative group">
    <div className="aspect-square rounded-lg overflow-hidden">
      <img
        src={file.preview}
        alt={file.name}
        className="w-full h-full object-cover transition-all duration-300 group-hover:scale-105"
      />
      <button
        onClick={() => onRemove(index)}
        className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full 
                 hover:bg-red-600 transition-colors z-10"
        disabled={uploading}
      >
        <X className="w-4 h-4" />
      </button>
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 
                    transition-opacity flex flex-col justify-end">
        <div className="p-3 space-y-2">
          {isEditing ? (
            <div className="flex items-center gap-2">
              <Input
                type="text"
                value={editName}
                onChange={onEditChange}
                className="text-xs py-1 h-7"
                autoFocus
              />
              <Button
                size="sm"
                onClick={onSave}
                className="h-7 w-7 p-0"
              >
                <Save className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <p className="text-white text-xs truncate flex-1">{file.name}</p>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onEdit(index, file.name)}
                className="h-6 w-6 p-0 ml-2"
              >
                <Edit2 className="w-3 h-3" />
              </Button>
            </div>
          )}
          <p className="text-gray-300 text-xs">{file.size} MB</p>
        </div>
      </div>
    </div>
  </div>
);

const PhotoGrid = ({ photos }) => (
  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 auto-rows-fr">
    {photos.map((photo, index) => (
      <div
        key={photo.id || index}
        className="group relative aspect-square rounded-xl overflow-hidden bg-gray-800/50"
      >
        <img
          src={photo.url}
          alt={photo.filename || `Photo ${index + 1}`}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent 
                      opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <p className="text-white text-sm font-medium truncate">
              {photo.custom_name || photo.filename || `Photo ${index + 1}`}
            </p>
            {photo.uploaded_at && (
              <p className="text-gray-300 text-xs mt-1">
                {new Date(photo.uploaded_at).toLocaleDateString()}
              </p>
            )}
            {photo.detections?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {photo.detections.map((detection, idx) => (
                  <span key={idx} className="bg-green-500/20 text-green-400 text-xs px-2 py-1 rounded-full">
                    #{detection.bib_number}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    ))}
  </div>
);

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
      
      const response = await apiFetch(`${API_BASE_URL}/meet/${eventData.id}/photos`);
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error || 'Failed to fetch photos');

      setPhotos(data.sort((a, b) => new Date(b.uploaded_at) - new Date(a.uploaded_at)));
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
    
    const { validFiles, invalidFiles } = files.reduce((acc, file) => {
      const isValidType = ALLOWED_FILE_TYPES.includes(file.type);
      const isValidSize = file.size <= FILE_SIZE_LIMIT;
      
      if (isValidType && isValidSize) {
        acc.validFiles.push({ file, customFileName: file.name });
      } else {
        acc.invalidFiles.push({
          name: file.name,
          reason: !isValidType ? 'Invalid file type' : 'File size exceeds 10MB'
        });
      }
      return acc;
    }, { validFiles: [], invalidFiles: [] });

    if (invalidFiles.length > 0) {
      setError(
        `Some files were not added:\n${invalidFiles
          .map(f => `${f.name} - ${f.reason}`)
          .join('\n')}`
      );
    }

    if (validFiles.length === 0) return;
    
    setSelectedFiles(prev => [...prev, ...validFiles]);
    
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

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;

    try {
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

      const response = await apiFetch(
        `${API_BASE_URL}/meet/${eventData.id}/photos`,
        { method: 'POST', body: formData }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to upload photos');

      setUploadStatus('Upload completed successfully!');
      setUploadProgress(100);

      const uploadedPhotos = data.uploadedPhotos || [];
      const uploadedPhotoIds = uploadedPhotos.map(photo => photo.id);
      const uploadedPhotoPaths = uploadedPhotos.map(photo => `${eventData.id}/${photo.filename}`);

      if (uploadedPhotoIds.length === 0) throw new Error('No photos were successfully uploaded');

      await handleBibDetection(uploadedPhotoIds, uploadedPhotoPaths);
      
      await fetchPhotos();
      
      // Reset states
      setTimeout(() => {
        setSelectedFiles([]);
        setFilePreview([]);
        setUploadStatus('');
        setUploadProgress(0);
        setDetectionStatus('');
      }, 2000);
      
    } catch (err) {
      console.error('Upload error:', err);
      setError(err.message);
      setUploadStatus('');
      setUploadProgress(0);
    } finally {
      setUploading(false);
      setDetectingBibs(false);
    }
  };

  const handleBibDetection = async (photoIds, photoPaths) => {
    setDetectingBibs(true);
    setDetectionStatus('Starting bib detection...');

    try {
      const response = await apiFetch(
        `${API_BASE_URL}/meet/${eventData.id}/detect-bibs`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoIds, photoPaths })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        let body = {};
        try { body = JSON.parse(errorText); } catch { /* non-JSON error page */ }
        const msg = body.error || `Failed to start bib detection (HTTP ${response.status})`;
        throw new Error(body.details ? `${msg}: ${body.details}` : msg);
      }

      const result = await response.json();
      const failedImages = Object.entries(result.detection_results || {})
        .filter(([, r]) => r.error);
      const failedBatches = result.batch_errors || [];
      if (failedImages.length || failedBatches.length) {
        console.warn('Bib detection partial failures:', { failedImages, failedBatches });
        setDetectionStatus(
          `Bib detection finished with problems: ${failedImages.length} image(s) and ` +
          `${failedBatches.length} batch(es) failed — see browser console for details.`
        );
      } else {
        setDetectionStatus('Bib detection completed successfully!');
      }
    } catch (err) {
      console.error('Detection error:', err);
      setError(`Detection error: ${err.message}`);
      throw err;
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
              
              <div className="relative">
                <input
                  type="file"
                  multiple
                  accept={ALLOWED_FILE_TYPES.join(',')}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={handleFileSelect}
                  disabled={uploading}
                />
                <Button 
                  onClick={selectedFiles.length > 0 ? handleUpload : undefined}
                  disabled={uploading || selectedFiles.length === 0}
                  className="bg-blue-600 hover:bg-blue-700 transition-colors relative"
                >
                  {uploadProgress > 0 && (
                    <div 
                      className="absolute inset-0 bg-blue-500/50 transition-all duration-300"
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
                          ? `Upload ${selectedFiles.length} Photo${selectedFiles.length !== 1 ? 's' : ''}` 
                          : 'Upload Photos'}
                      </>
                    )}
                  </div>
                </Button>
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
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filePreview.map((file, index) => (
                  <PhotoPreview
                    key={index}
                    file={file}
                    index={index}
                    onRemove={(idx) => {
                      setSelectedFiles(prev => prev.filter((_, i) => i !== idx));
                      setFilePreview(prev => prev.filter((_, i) => i !== idx));
                      if (editingIndex === idx) {
                        setEditingIndex(null);
                        setEditName('');
                      }
                    }}
                    onEdit={(idx, name) => {
                      setEditingIndex(idx);
                      setEditName(name);
                    }}
                    isEditing={editingIndex === index}
                    editName={editName}
                    onEditChange={(e) => setEditName(e.target.value)}
                    onSave={() => {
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
                    }}
                    uploading={uploading}
                  />
                ))}
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <LoadingState />
          ) : photos.length === 0 ? (
            <EmptyState />
          ) : (
            <PhotoGrid photos={photos} />
          )}
        </CardContent>
      </Card>

      <StatusNotification 
        uploadStatus={uploadStatus}
        detectionStatus={detectionStatus}
        uploading={uploading}
        detectingBibs={detectingBibs}
      />
    </div>
  );
};

export default DetectAfterUploadTab;