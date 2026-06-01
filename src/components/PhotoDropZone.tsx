/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Image as ImageIcon, Camera, Trash, ZoomIn, Minimize2, Maximize2 } from 'lucide-react';
import { Photo } from '../types';

interface PhotoDropZoneProps {
  photos: Photo[];
  onAddPhotos: (newPhotos: Photo[]) => void;
  onRemovePhoto: (index: number) => void;
  onResizePhoto: (index: number, newSize: 'S' | 'M' | 'L' | 'XL') => void;
  onZoomPhoto: (photoData: string) => void;
  idPrefix: string;
  subText?: string;
  isLocked?: boolean;
}

export default function PhotoDropZone({
  photos,
  onAddPhotos,
  onRemovePhoto,
  onResizePhoto,
  onZoomPhoto,
  idPrefix,
  subText = 'or drag & drop files here',
  isLocked = false,
}: PhotoDropZoneProps) {
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFiles = (files: FileList) => {
    if (isLocked) return;
    const validFiles = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (validFiles.length === 0) return;

    const loadedPhotos: Photo[] = [];
    let processedCount = 0;

    validFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;

        // Downscale image to stay ultra robust on quota
        const img = new Image();
        img.onload = () => {
          const maxDimension = 1200;
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;
          
          let w = width;
          let h = height;
          
          if (width > maxDimension || height > maxDimension) {
            const scale = maxDimension / Math.max(width, height);
            w = Math.round(width * scale);
            h = Math.round(height * scale);
          }
          
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const compressed = canvas.toDataURL('image/jpeg', 0.85);
            loadedPhotos.push({
              data: compressed,
              size: 'M',
            });
          }

          processedCount++;
          if (processedCount === validFiles.length) {
            onAddPhotos(loadedPhotos);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked) return;
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    }
  };

  const triggerSize = (index: number, currentSize: 'S' | 'M' | 'L' | 'XL', direction: number) => {
    if (isLocked) return;
    const sizes: Array<'S' | 'M' | 'L' | 'XL'> = ['S', 'M', 'L', 'XL'];
    const currIndex = sizes.indexOf(currentSize);
    let nextIndex = currIndex + direction;
    if (nextIndex >= 0 && nextIndex < sizes.length) {
      onResizePhoto(index, sizes[nextIndex]);
    }
  };

  const sizeClasses: Record<'S' | 'M' | 'L' | 'XL', string> = {
    S: 'w-24 h-24 md:w-32 md:h-32',
    M: 'w-44 h-36 md:w-56 md:h-44',
    L: 'w-64 h-48 md:w-80 md:h-60',
    XL: 'w-full h-auto max-h-[300px] md:max-h-[400px]',
  };

  return (
    <div className="space-y-4">
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`border-1.5 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-all ${
          isLocked ? 'border-slate-200 bg-slate-100/50 opacity-60 pointer-events-none' :
          dragActive
            ? 'border-emerald-500 bg-emerald-50/50'
            : 'border-slate-200 bg-slate-50/55 hover:bg-slate-50'
        }`}
      >
        <div className="flex flex-wrap gap-2.5 justify-center mb-2">
          <input
            type="file"
            id={`file-gallery-${idPrefix}`}
            accept="image/*"
            multiple
            disabled={isLocked}
            onChange={handleChange}
            className="hidden"
          />
          <input
            type="file"
            id={`file-camera-${idPrefix}`}
            accept="image/*"
            capture="environment"
            disabled={isLocked}
            onChange={handleChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={isLocked}
            onClick={() => !isLocked && document.getElementById(`file-gallery-${idPrefix}`)?.click()}
            className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
          >
            <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
            Add from Gallery
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => !isLocked && document.getElementById(`file-camera-${idPrefix}`)?.click()}
            className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
          >
            <Camera className="w-3.5 h-3.5 text-slate-500" />
            Capture with Camera
          </button>
        </div>

        <p className="text-slate-400 text-[11px] font-medium hidden md:block">
          {isLocked ? "Photos are locked under this digital signature. Clear signature to upload." : subText}
        </p>
      </div>

      {/* Photo Previews */}
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-4 items-start p-1.5 bg-slate-50 rounded-xl border border-slate-200/60 shadow-inner">
          {photos.map((photo, index) => {
            const isXL = photo.size === 'XL';
            return (
              <div
                key={index}
                className={`relative border border-slate-250 bg-white rounded-lg shadow-sm overflow-hidden flex flex-col group transition-all duration-200 ${
                  sizeClasses[photo.size]
                }`}
              >
                <div className="w-full flex-1 bg-slate-900 flex items-center justify-center relative min-h-[80px]">
                  <img
                    src={photo.data}
                    alt="Evidence observation"
                    className="max-h-full max-w-full object-contain cursor-zoom-in"
                    onClick={() => onZoomPhoto(photo.data)}
                  />

                  {/* Actions overlay panel */}
                  <div className="absolute top-1.5 right-1.5 flex gap-1 transform opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                    <button
                      type="button"
                      onClick={() => onZoomPhoto(photo.data)}
                      className="p-1 px-1.5 bg-slate-800/90 text-white hover:bg-slate-900 rounded-md text-[10px] uppercase font-bold flex items-center gap-0.5 shadow-sm cursor-pointer"
                      title="Zoom preview"
                    >
                      <ZoomIn className="w-3 h-3" />
                      View
                    </button>
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => onRemovePhoto(index)}
                        className="p-1 bg-red-600 hover:bg-red-700 text-white rounded-md shadow-sm cursor-pointer"
                        title="Delete photo"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Size label tag on bottom-left */}
                  <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-[9px] uppercase font-bold tracking-wider text-slate-300 backdrop-blur-xs select-none">
                    Size: {photo.size}
                  </span>
                </div>

                {/* Size Controls Footer */}
                <div className="p-1.5 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center z-10 text-xs">
                  <div className="flex w-full items-center justify-between text-xs">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Adjust grid</span>
                    <div className="flex bg-white rounded-md border border-slate-200 p-0.5 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => triggerSize(index, photo.size, -1)}
                        disabled={photo.size === 'S' || isLocked}
                        className="px-2 py-0.5 text-[11px] font-extrabold hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent rounded-xs select-none transition-colors"
                      >
                        −
                      </button>
                      <span className="px-2 text-[10px] font-bold text-slate-700 flex items-center select-none">
                        {photo.size}
                      </span>
                      <button
                        type="button"
                        onClick={() => triggerSize(index, photo.size, 1)}
                        disabled={photo.size === 'XL' || isLocked}
                        className="px-2 py-0.5 text-[11px] font-extrabold hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent rounded-xs select-none transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
