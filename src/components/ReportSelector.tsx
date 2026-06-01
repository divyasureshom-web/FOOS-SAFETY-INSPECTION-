/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ClipboardList, Plus, FileSpreadsheet, Calendar, MapPin, Trash2, Edit2, Check, X, Search } from 'lucide-react';
import { InspectionReport } from '../types';

interface ReportSelectorProps {
  reports: InspectionReport[];
  activeReportId: string;
  onSelectReport: (id: string) => void;
  onCreateReport: (name?: string) => void;
  onRenameReport: (id: string, newName: string) => void;
  onDeleteReport: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function ReportSelector({
  reports,
  activeReportId,
  onSelectReport,
  onCreateReport,
  onRenameReport,
  onDeleteReport,
  isOpen,
  onClose,
}: ReportSelectorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const handleStartRename = (report: InspectionReport, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(report.id);
    setEditName(report.name);
  };

  const handleSaveRename = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (editName.trim()) {
      onRenameReport(id, editName.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteReport(id);
  };

  function countIssues(report: InspectionReport) {
    let open = 0, partial = 0, closed = 0;
    report.sections.forEach((sec) => {
      sec.issues.forEach((iss) => {
        // Only count issues that have some input or photos
        const hasContent = iss.finding.trim() || iss.suggestedAction.trim() || iss.correctiveAction.text.trim() || iss.photos.length > 0 || iss.correctiveAction.photos.length > 0;
        if (!hasContent) return;
        
        if (iss.status === 'open') open++;
        else if (iss.status === 'partial') partial++;
        else if (iss.status === 'closed') closed++;
      });
    });
    return { open, partial, closed, total: open + partial + closed };
  }

  const filteredReports = reports.filter((r) =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.inspector.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      {/* Backdrop for mobile */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="lg:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* Sidebar Drawer */}
      <div className={`fixed inset-y-0 left-0 bg-slate-900 text-slate-100 w-80 max-w-[85vw] flex flex-col z-50 transform lg:transform-none transition-transform duration-200 shadow-xl lg:shadow-none lg:static lg:z-auto ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="w-5.5 h-5.5 text-emerald-400" />
            <h2 className="font-bold text-sm tracking-widest uppercase">My Inspections</h2>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="lg:hidden p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Create new bar */}
        <div className="p-4 border-b border-slate-800">
          <button
            type="button"
            onClick={() => {
              onCreateReport();
              onClose();
            }}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-4 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-white font-semibold text-xs rounded-lg shadow-sm cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Inspection
          </button>
        </div>

        {/* Filter / Search */}
        <div className="px-4 py-2 bg-slate-950/40 border-b border-slate-800 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Search reports/locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none text-xs focus:ring-0 w-full placeholder-slate-600 focus:outline-none text-slate-200"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')}>
              <X className="w-3 h-3 text-slate-500 hover:text-white" />
            </button>
          )}
        </div>

        {/* Scrollable List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
          {filteredReports.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs text-medium">
              {searchQuery ? 'No match found.' : 'No saved inspections.'}
            </div>
          ) : (
            filteredReports.map((report) => {
              const isActive = report.id === activeReportId;
              const isEditing = report.id === editingId;
              const stats = countIssues(report);

              return (
                <div
                  key={report.id}
                  onClick={() => {
                    if (!isEditing) {
                      onSelectReport(report.id);
                      onClose();
                    }
                  }}
                  className={`p-4 cursor-pointer text-left transition-colors flex flex-col gap-2 relative ${
                    isActive 
                      ? 'bg-slate-800/80 border-l-4 border-emerald-400' 
                      : 'hover:bg-slate-850/50 border-l-4 border-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    {isEditing ? (
                      <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="bg-slate-950 text-xs px-2 py-1 rounded border border-slate-700 font-semibold focus:outline-none focus:border-emerald-500 text-white w-full"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={(e) => handleSaveRename(report.id, e)}
                          className="p-1 text-emerald-400 hover:bg-slate-900 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelRename}
                          className="p-1 text-red-400 hover:bg-slate-900 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="font-semibold text-xs text-slate-100 tracking-wide line-clamp-1 w-full pr-12">
                        {report.name}
                      </div>
                    )}

                    {!isEditing && (
                      <div className="absolute right-3 top-3 flex items-center gap-1 opacity-40 hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => handleStartRename(report, e)}
                          className="p-1 hover:bg-slate-750 text-slate-400 hover:text-white rounded transition-colors"
                          title="Rename"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDelete(report.id, e)}
                          className="p-1 hover:bg-red-950 hover:text-red-400 text-slate-400 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Metadata Row */}
                  <div className="space-y-1 text-[11px] text-slate-400 font-medium">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 opacity-60 text-slate-500" />
                      <span>{report.date || '--/--/----'}</span>
                    </div>

                    {report.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 opacity-60 text-slate-500" />
                        <span className="line-clamp-1">{report.location}</span>
                      </div>
                    )}
                  </div>

                  {/* Status Pills */}
                  {stats.total > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {stats.open > 0 && (
                        <span className="text-[9px] bg-red-950/80 border border-red-900 text-red-300 font-bold px-1.5 py-0.5 rounded-sm">
                          {stats.open} Open
                        </span>
                      )}
                      {stats.partial > 0 && (
                        <span className="text-[9px] bg-amber-950/80 border border-amber-900 text-amber-300 font-bold px-1.5 py-0.5 rounded-sm">
                          {stats.partial} In-Progress
                        </span>
                      )}
                      {stats.closed > 0 && (
                        <span className="text-[9px] bg-emerald-950/80 border border-emerald-900 text-emerald-300 font-bold px-1.5 py-0.5 rounded-sm">
                          {stats.closed} Solved
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer label */}
        <div className="p-4 border-t border-slate-800 text-[10px] text-slate-500 text-center uppercase tracking-widest bg-slate-950/30">
          v14 Master Template Core
        </div>
      </div>
    </>
  );
}
