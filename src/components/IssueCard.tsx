/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Trash, CalendarClock, Briefcase, FileSignature, Sparkles } from 'lucide-react';
import { Issue, Photo } from '../types';
import PhotoDropZone from './PhotoDropZone';

interface IssueCardProps {
  key?: React.Key;
  issue: Issue;
  index: number;
  sectionIndex: number;
  isLocked?: boolean;
  onUpdate: (updatedIssue: Issue) => void;
  onRemove: () => void;
  onZoomPhoto: (photoData: string) => void;
}

export default function IssueCard({
  issue,
  index,
  sectionIndex,
  isLocked = false,
  onUpdate,
  onRemove,
  onZoomPhoto,
}: IssueCardProps) {
  
  const handleFieldChange = (field: keyof Issue, value: any) => {
    onUpdate({ ...issue, [field]: value });
  };

  const handleCAFieldChange = (field: string, value: any) => {
    const correctiveAction = { ...issue.correctiveAction, [field]: value };
    
    // Auto timestamp on text entry
    if (field === 'text' && value.trim() && !correctiveAction.timestamp) {
      correctiveAction.timestamp = new Date().toISOString();
    } else if (field === 'text' && !value.trim() && correctiveAction.photos.length === 0) {
      correctiveAction.timestamp = '';
    }
    
    onUpdate({ ...issue, correctiveAction });
  };

  const handleAddIssuePhotos = (newPhotos: Photo[]) => {
    onUpdate({ ...issue, photos: [...issue.photos, ...newPhotos] });
  };

  const handleRemoveIssuePhoto = (photoIdx: number) => {
    const photos = [...issue.photos];
    photos.splice(photoIdx, 1);
    onUpdate({ ...issue, photos });
  };

  const handleResizeIssuePhoto = (photoIdx: number, size: 'S' | 'M' | 'L' | 'XL') => {
    const photos = [...issue.photos];
    photos[photoIdx] = { ...photos[photoIdx], size };
    onUpdate({ ...issue, photos });
  };

  const handleAddCAPhotos = (newPhotos: Photo[]) => {
    const correctiveAction = { ...issue.correctiveAction };
    correctiveAction.photos = [...correctiveAction.photos, ...newPhotos];
    
    // Auto timestamp on photo addition
    if (!correctiveAction.timestamp) {
      correctiveAction.timestamp = new Date().toISOString();
    }
    onUpdate({ ...issue, correctiveAction });
  };

  const handleRemoveCAPhoto = (photoIdx: number) => {
    const correctiveAction = { ...issue.correctiveAction };
    const photos = [...correctiveAction.photos];
    photos.splice(photoIdx, 1);
    correctiveAction.photos = photos;
    
    // Clear timestamp if empty
    if (!correctiveAction.text.trim() && photos.length === 0) {
      correctiveAction.timestamp = '';
    }
    onUpdate({ ...issue, correctiveAction });
  };

  const handleResizeCAPhoto = (photoIdx: number, size: 'S' | 'M' | 'L' | 'XL') => {
    const correctiveAction = { ...issue.correctiveAction };
    const photos = [...correctiveAction.photos];
    photos[photoIdx] = { ...photos[photoIdx], size };
    correctiveAction.photos = photos;
    onUpdate({ ...issue, correctiveAction });
  };

  const getStatusColor = (status: 'open' | 'partial' | 'closed') => {
    switch (status) {
      case 'open':
        return 'bg-red-50 text-red-700 border-red-200 focus:ring-red-400';
      case 'partial':
        return 'bg-amber-50 text-amber-700 border-amber-200 focus:ring-amber-400';
      case 'closed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-250 focus:ring-emerald-400';
    }
  };

  const formatTimestamp = (isoString: string) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString([], {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }) + ' · ' + date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return isoString;
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs hover:shadow-sm transition-shadow bg-white">
      {/* Card Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`inline-block w-2.5 h-2.5 rounded-full ${
            issue.status === 'open' ? 'bg-red-500' : issue.status === 'partial' ? 'bg-amber-500' : 'bg-emerald-500'
          }`} />
          <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            Issue #{index + 1}
          </h4>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Status badge */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
            <select
              value={issue.status}
              disabled={isLocked}
              onChange={(e) => handleFieldChange('status', e.target.value as any)}
              className={`text-xs font-semibold rounded-lg border py-1.5 px-3 focus:outline-none focus:ring-2 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed disabled:text-slate-500 ${getStatusColor(issue.status)}`}
            >
              <option value="open">🔴 Open</option>
              <option value="partial">🟡 In Progress</option>
              <option value="closed">🟢 Closed</option>
            </select>
          </div>

          {!isLocked && (
            <button
              type="button"
              onClick={onRemove}
              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
              title="Delete issue"
            >
              <Trash className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 md:p-5 space-y-5">
        {/* Finding and Action required fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-sky-500" />
              Finding / Observation
            </label>
            <textarea
              rows={3}
              placeholder="Describe what was observed..."
              value={issue.finding}
              disabled={isLocked}
              onChange={(e) => handleFieldChange('finding', e.target.value)}
              className="text-sm py-2 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 bg-slate-50/50 resize-y min-h-[72px] disabled:opacity-75 disabled:cursor-not-allowed"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5 text-indigo-500" />
              Suggested Action / Recommendation
            </label>
            <textarea
              rows={3}
              placeholder="Recommended corrective measure..."
              value={issue.suggestedAction}
              disabled={isLocked}
              onChange={(e) => handleFieldChange('suggestedAction', e.target.value)}
              className="text-sm py-2 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 bg-slate-50/50 resize-y min-h-[72px] disabled:opacity-75 disabled:cursor-not-allowed"
            />
          </div>
        </div>

        {/* Observation Photos */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Issue Photo Evidence
          </label>
          <PhotoDropZone
            photos={issue.photos}
            onAddPhotos={handleAddIssuePhotos}
            onRemovePhoto={handleRemoveIssuePhoto}
            onResizePhoto={handleResizeIssuePhoto}
            onZoomPhoto={onZoomPhoto}
            idPrefix={`issue-${sectionIndex}-${index}`}
            subText="or drag & drop issue photos here"
            isLocked={isLocked}
          />
        </div>

        {/* Divider / Transition to Corrective Action */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-slate-100" />
          </div>
          <div className="relative flex justify-center text-xs font-bold uppercase tracking-widest">
            <span className="bg-white px-3 text-emerald-600 border border-emerald-100 py-1 rounded-full text-[10px] shadow-2xs">
              Remediation Action Log
            </span>
          </div>
        </div>

        {/* Corrective Action Section */}
        <div className="bg-emerald-50/30 rounded-xl border border-emerald-100 p-4 space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
              <FileSignature className="w-3.5 h-3.5 text-emerald-600" />
              Corrective Action Taken & Responsible Parties
            </label>
            <textarea
              rows={3}
              placeholder="Describe the corrective action taken or planned..."
              value={issue.correctiveAction.text}
              disabled={isLocked}
              onChange={(e) => handleCAFieldChange('text', e.target.value)}
              className="text-sm py-2 px-3 border border-emerald-250/50 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white text-slate-800 bg-white placeholder-emerald-800/40 resize-y min-h-[64px] disabled:opacity-75 disabled:cursor-not-allowed"
            />
          </div>

          {/* Remediation Details: Person & Timestamp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-emerald-700 uppercase tracking-wider">Responsible Person</label>
              <input
                type="text"
                placeholder="Name or job role..."
                value={issue.correctiveAction.responsiblePerson}
                disabled={isLocked}
                onChange={(e) => handleCAFieldChange('responsiblePerson', e.target.value)}
                className="text-xs py-1.5 px-3 border border-emerald-250/50 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white text-slate-800 bg-white disabled:opacity-75 disabled:cursor-not-allowed"
              />
            </div>
            
            {issue.correctiveAction.timestamp ? (
              <div className="flex flex-col gap-1">
                <span className="text-[9px] font-bold text-emerald-700 uppercase tracking-wider">Lodged Timestamp</span>
                <div className="bg-white border border-emerald-200/50 border-dashed rounded-lg px-3 py-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-800 shadow-3xs">
                  <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                  {formatTimestamp(issue.correctiveAction.timestamp)}
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-emerald-700/60 font-medium italic pb-2 text-right">
                Corrective action not logged yet
              </div>
            )}
          </div>

          {/* Corrective Action Evidence Photos */}
          <div className="flex flex-col gap-1.5 pt-1">
            <label className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
              Corrective Action Photo Evidence
            </label>
            <PhotoDropZone
              photos={issue.correctiveAction.photos}
              onAddPhotos={handleAddCAPhotos}
              onRemovePhoto={handleRemoveCAPhoto}
              onResizePhoto={handleResizeCAPhoto}
              onZoomPhoto={onZoomPhoto}
              idPrefix={`ca-${sectionIndex}-${index}`}
              subText="or drag & drop corrective action photos here"
              isLocked={isLocked}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
