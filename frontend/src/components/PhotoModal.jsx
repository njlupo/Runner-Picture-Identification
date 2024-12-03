import React from 'react';
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { X } from 'lucide-react';

const PhotoModal = ({ isOpen, onClose, photo, athleteName, meetName }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl p-0 bg-transparent border-0">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-2 bg-black/50 hover:bg-black/70 rounded-full z-50"
        >
          <X className="h-4 w-4 text-white" />
        </button>
        <div className="relative">
          <img
            src={photo?.url}
            alt={`${athleteName || 'Team photo'} at ${meetName}`}
            className="w-full h-full object-contain rounded-lg"
          />
          {(athleteName || meetName) && (
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-black/50 text-white rounded-b-lg">
              {athleteName && <div className="font-medium">{athleteName}</div>}
              {meetName && <div className="text-sm text-gray-300">{meetName}</div>}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PhotoModal;