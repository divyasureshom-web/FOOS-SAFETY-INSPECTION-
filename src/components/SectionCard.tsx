/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { Section, Issue } from '../types';
import { createDefaultIssue } from '../utils/db';
import IssueCard from './IssueCard';

interface SectionCardProps {
  key?: React.Key;
  section: Section;
  index: number;
  isLocked?: boolean;
  onUpdate: (updatedSection: Section) => void;
  onRemove: () => void;
  onZoomPhoto: (photoData: string) => void;
}

export default function SectionCard({
  section,
  index,
  isLocked = false,
  onUpdate,
  onRemove,
  onZoomPhoto,
}: SectionCardProps) {
  
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ ...section, name: e.target.value });
  };

  const toggleOpen = () => {
    onUpdate({ ...section, open: !section.open });
  };

  const handleUpdateIssue = (issueIdx: number, updatedIssue: Issue) => {
    const issues = [...section.issues];
    issues[issueIdx] = updatedIssue;
    onUpdate({ ...section, issues });
  };

  const handleAddIssue = () => {
    onUpdate({
      ...section,
      open: true, // Auto open if clicked
      issues: [...section.issues, createDefaultIssue()],
    });
  };

  const handleRemoveIssue = (issueIdx: number) => {
    if (section.issues.length === 1) {
      alert("At least one issue is required inside a section. You can delete the entire section if it's no longer needed.");
      return;
    }
    const issues = [...section.issues];
    issues.splice(issueIdx, 1);
    onUpdate({ ...section, issues });
  };

  return (
    <div className="bg-slate-50/20 border border-slate-200 rounded-xl overflow-hidden shadow-xs">
      {/* Section Header */}
      <div 
        onClick={toggleOpen}
        className="bg-white border-b border-slate-150 px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap cursor-pointer select-none hover:bg-slate-50/50 transition-colors"
      >
        <div className="flex items-center gap-3 flex-1 min-w-[180px]">
          <input
            type="text"
            placeholder="Enter section name..."
            value={section.name}
            disabled={isLocked}
            onChange={handleNameChange}
            onClick={(e) => e.stopPropagation()} // Stop accordion toggle when typing name
            className="text-sm font-semibold text-slate-800 placeholder-slate-450 bg-transparent border-b border-transparent hover:border-slate-300 focus:outline-none focus:border-slate-600 focus:bg-white px-1.5 py-0.5 rounded-md w-full max-w-[280px] disabled:opacity-75 disabled:cursor-not-allowed"
          />
          
          <span className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold border border-slate-200 rounded-full px-2.5 py-0.5">
            {section.issues.length} {section.issues.length === 1 ? 'issue' : 'issues'}
          </span>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {!isLocked && (
            <button
              type="button"
              onClick={onRemove}
              className="text-xs font-semibold py-1.5 px-3 bg-red-50 border border-red-100 text-red-600 hover:bg-red-100 transition-colors rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Section
            </button>
          )}

          <button
            type="button"
            onClick={toggleOpen}
            className="p-1 px-1.5 bg-slate-50 rounded-lg text-slate-400 hover:text-slate-600 border border-slate-200 cursor-pointer"
          >
            {section.open ? (
              <ChevronUp className="w-4 h-4 transition-transform" />
            ) : (
              <ChevronDown className="w-4 h-4 transition-transform" />
            )}
          </button>
        </div>
      </div>

      {/* Section Body */}
      {section.open && (
        <div className="p-4 md:p-5 space-y-4">
          <div className="space-y-4">
            {section.issues.map((issue, issueIdx) => (
              <IssueCard
                key={issue.id}
                issue={issue}
                index={issueIdx}
                sectionIndex={index}
                isLocked={isLocked}
                onUpdate={(newIssue) => handleUpdateIssue(issueIdx, newIssue)}
                onRemove={() => handleRemoveIssue(issueIdx)}
                onZoomPhoto={onZoomPhoto}
              />
            ))}
          </div>

          {!isLocked && (
            <button
              type="button"
              onClick={handleAddIssue}
              className="w-full flex items-center justify-center gap-1.5 py-3 border-2 border-dashed border-slate-200 rounded-xl font-semibold text-slate-500 hover:bg-white hover:text-slate-800 hover:border-slate-400 transition-colors text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Issue Block
            </button>
          )}
        </div>
      )}
    </div>
  );
}
