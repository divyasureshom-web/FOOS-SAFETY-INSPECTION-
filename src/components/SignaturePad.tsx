/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { LucideIcon, Pen, Type, Camera, ArrowUpFromLine, RefreshCcw, Check, Trash } from 'lucide-react';
import { SignOffBlock } from '../types';

interface SignaturePadProps {
  block: SignOffBlock;
  title: string;
  badge: 'PIC' | 'FSS' | 'Sr FSS' | 'FSM' | 'Sr FSM' | string;
  badgeClass: string;
  isLocked?: boolean;
  onChange: (updatedBlock: SignOffBlock) => void;
  roleSelect?: React.ReactNode;
}

export default function SignaturePad({
  block,
  title,
  badge,
  badgeClass,
  isLocked = false,
  onChange,
  roleSelect,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const parentRef = useRef<HTMLDivElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });
  const [dragActive, setDragActive] = useState(false);

  // Set active tab
  const activeTab = block.type;

  const handleTabChange = (type: 'drawn' | 'typed' | 'uploaded') => {
    if (isLocked) return;
    onChange({ ...block, type });
  };

  // Resize canvas function to support drawing at correct proportions
  const resizeCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const parentWidth = parentRef.current?.clientWidth || rect.width || 420;
      canvas.width = parentWidth;
      canvas.height = 160;

      // Draw stored signature if available
      if (block.type === 'drawn' && block.signatureData) {
        const img = new Image();
        img.onload = () => {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }
        };
        img.src = block.signatureData;
      }
    }
  };

  useEffect(() => {
    if (activeTab === 'drawn') {
      // Small delay to ensure panel renders
      const timer = setTimeout(() => {
        resizeCanvas();
      }, 50);
      window.addEventListener('resize', resizeCanvas);
      return () => {
        window.removeEventListener('resize', resizeCanvas);
        clearTimeout(timer);
      };
    }
  }, [activeTab]);

  // Paint signature if we switch to drawn and have signatureData
  useEffect(() => {
    if (activeTab === 'drawn' && block.signatureData && block.signatureData.startsWith('data:image')) {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const img = new Image();
          img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          };
          img.src = block.signatureData;
        }
      }
    }
  }, [activeTab, block.signatureData]);

  // Drawing implementations
  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if ('touches' in e) {
      if (e.touches.length === 0) return { x: 0, y: 0 };
      const touch = e.touches[0];
      return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY,
      };
    } else {
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    }
  };

  const handlePointerDown = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (isLocked) return;
    e.preventDefault();
    const pos = getCoordinates(e);
    setIsDrawing(true);
    setLastPos(pos);
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (isLocked) return;
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentPos = getCoordinates(e);

    ctx.beginPath();
    ctx.strokeStyle = '#1e293b'; // slate-800
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(currentPos.x, currentPos.y);
    ctx.stroke();

    setLastPos(currentPos);
  };

  const handlePointerUpOrLeave = () => {
    if (isLocked) return;
    if (isDrawing) {
      setIsDrawing(false);
      const canvas = canvasRef.current;
      if (canvas) {
        const dataUrl = canvas.toDataURL('image/png');
        onChange({ ...block, signatureData: dataUrl });
      }
    }
  };

  const clearCanvas = () => {
    if (isLocked && !block.signatureData) return; // Allow clear only if self-signed to unlock
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    onChange({ ...block, signatureData: '' });
  };

  // Typed Signature Handler
  const handleTypeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked) return;
    onChange({ ...block, signatureData: e.target.value });
  };

  // Upload/Drop Signature handlers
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

  const processSignatureFile = (file: File) => {
    if (isLocked) return;
    if (!file.type.match('image.*')) {
      alert('Selected file must be an image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      
      // Let's draw it into an image, scale it clean so DB is fast
      const img = new Image();
      img.onload = () => {
        const maxW = 500;
        const maxH = 180;
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const scale = Math.min(maxW / width, maxH / height, 1);
        
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const scaledDataUrl = canvas.toDataURL('image/png');
          onChange({ ...block, signatureData: scaledDataUrl });
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (isLocked) return;
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSignatureFile(e.dataTransfer.files[0]);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked) return;
    if (e.target.files && e.target.files[0]) {
      processSignatureFile(e.target.files[0]);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4" ref={parentRef}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 tracking-wide uppercase">{title}</h3>
          <p className="text-xs text-slate-500 font-medium">Digital authentication</p>
        </div>
        <span className={`text-[10px] uppercase font-bold py-1 px-3.5 rounded-full border tracking-wider shadow-xs ${badgeClass}`}>
          {badge}
        </span>
      </div>

      {roleSelect}

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleTabChange('drawn')}
          className={`flex-1 py-2 text-center text-xs font-semibold cursor-pointer border-b-2 transition-all duration-150 flex items-center justify-center gap-1.5 ${
            activeTab === 'drawn'
              ? 'text-sky-600 border-sky-600'
              : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <Pen className="w-3.5 h-3.5" />
          Draw
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleTabChange('typed')}
          className={`flex-1 py-2 text-center text-xs font-semibold cursor-pointer border-b-2 transition-all duration-150 flex items-center justify-center gap-1.5 ${
            activeTab === 'typed'
              ? 'text-sky-600 border-sky-600'
              : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <Type className="w-3.5 h-3.5" />
          Type
        </button>
        <button
          type="button"
          disabled={isLocked}
          onClick={() => handleTabChange('uploaded')}
          className={`flex-1 py-2 text-center text-xs font-semibold cursor-pointer border-b-2 transition-all duration-150 flex items-center justify-center gap-1.5 ${
            activeTab === 'uploaded'
              ? 'text-sky-600 border-sky-600'
              : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <Camera className="w-3.5 h-3.5" />
          Upload
        </button>
      </div>

      {/* Content */}
      <div className="min-h-[140px]">
        {/* Drawn tab content */}
        {activeTab === 'drawn' && (
          <div className="space-y-2">
            <div className={`border border-slate-200 rounded-lg bg-slate-50 relative overflow-hidden group ${isLocked ? 'pointer-events-none' : ''}`}>
              <canvas
                ref={canvasRef}
                onMouseDown={handlePointerDown}
                onMouseMove={handlePointerMove}
                onMouseUp={handlePointerUpOrLeave}
                onMouseLeave={handlePointerUpOrLeave}
                onTouchStart={handlePointerDown}
                onTouchMove={handlePointerMove}
                onTouchEnd={handlePointerUpOrLeave}
                className={`block w-full h-[140px] touch-none ${isLocked ? 'cursor-not-allowed opacity-80' : 'cursor-crosshair'}`}
              />
              {!block.signatureData && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-1 select-none">
                  <Pen className="w-6 h-6 text-slate-300 stroke-[1.5]" />
                  <span className="text-xs font-medium">Draw signature here</span>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearCanvas}
                disabled={isLocked && !block.signatureData}
                className="text-[11px] font-medium py-1 px-3 rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-red-500 hover:border-red-200 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-500 disabled:hover:border-slate-200"
              >
                <Trash className="w-3 h-3" />
                Clear Pad
              </button>
            </div>
          </div>
        )}

        {/* Typed tab content */}
        {activeTab === 'typed' && (
          <div className="space-y-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Type Your Full Name</label>
              <input
                type="text"
                placeholder="Enter signature name..."
                value={block.signatureData || ''}
                disabled={isLocked}
                onChange={handleTypeChange}
                className="w-full text-sm py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 font-medium disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
            <div className="border border-slate-200 border-dashed rounded-lg bg-white p-4 min-h-[70px] flex flex-col items-center justify-center select-none shadow-inner relative">
              <span
                style={{ fontFamily: "'Brush Script MT', 'Segoe Print', cursive" }}
                className="text-3xl text-slate-800 tracking-wide text-center"
              >
                {block.signatureData || 'Signature Preview'}
              </span>
              {block.signatureData && (
                <div className="mt-2 text-right w-full flex justify-end">
                  <button
                    type="button"
                    disabled={isLocked && !block.signatureData}
                    onClick={() => onChange({ ...block, signatureData: '' })}
                    className="text-[10px] font-semibold py-1 px-2.5 bg-red-50 border border-red-100 rounded-md text-red-650 cursor-pointer hover:bg-red-100 transition-colors flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-50"
                  >
                    <Trash className="w-3 h-3" />
                    Clear styled signature
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Uploaded tab content */}
        {activeTab === 'uploaded' && (
          <div className="space-y-3">
            {!block.signatureData ? (
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors max-h-[160px] ${
                  isLocked ? 'border-slate-200 bg-slate-100/50 opacity-60 cursor-not-allowed pointer-events-none' :
                  dragActive ? 'border-sky-500 bg-sky-50 cursor-pointer' : 'border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer'
                }`}
                onClick={() => {
                  if (isLocked) return;
                  const uploadIn = document.getElementById(`sig-file-in-${title.replace(/\s+/g, '')}`);
                  uploadIn?.click();
                }}
              >
                <input
                  type="file"
                  id={`sig-file-in-${title.replace(/\s+/g, '')}`}
                  accept="image/*"
                  disabled={isLocked}
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <ArrowUpFromLine className="w-6 h-6 text-slate-400 stroke-[1.5]" />
                <div>
                  <p className="text-xs font-semibold text-slate-700">Choose file or drag & drop</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Supports JPG, PNG</p>
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 bg-white rounded-lg p-3 flex flex-col items-center justify-center gap-3 relative shadow-inner">
                <img
                  src={block.signatureData}
                  alt="Uploaded authentication"
                  className="max-h-[90px] object-contain"
                />
                <button
                  type="button"
                  disabled={isLocked && !block.signatureData}
                  onClick={() => onChange({ ...block, signatureData: '' })}
                  className="text-[10px] font-semibold py-1 px-3 bg-red-50 border border-red-100 rounded-md text-red-600 hover:bg-red-100 transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-50"
                >
                  <Trash className="w-3 h-3" />
                  Remove Signed Image
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Signature Name & Date fields */}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Printed Name</label>
          <input
            type="text"
            placeholder="Full printed name"
            value={block.name || ''}
            disabled={isLocked}
            onChange={(e) => onChange({ ...block, name: e.target.value })}
            className="text-xs py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Auth Date</label>
          <input
            type="date"
            value={block.date || ''}
            disabled={isLocked}
            onChange={(e) => onChange({ ...block, date: e.target.value })}
            className="text-xs py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>
      </div>
    </div>
  );
}
