/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Menu, 
  Plus, 
  RotateCcw, 
  Printer, 
  Share2, 
  Save, 
  CloudOff,
  Cloud,
  Layers,
  ChevronDown,
  X,
  FileCheck,
  AlertCircle,
  Check
} from 'lucide-react';

import { motion, AnimatePresence } from 'motion/react';

import { 
  InspectionReport, 
  Section, 
  Issue, 
  SignOffBlock 
} from './types';

import { 
  getAllReportsFromDB, 
  getReportFromDB, 
  saveReportToDB, 
  deleteReportFromDB, 
  createDefaultReport,
  createDefaultSection,
  createDefaultIssue,
  generateUniqueId
} from './utils/db';

import { exportReportToHTML } from './utils/export';
import ReportSelector from './components/ReportSelector';
import SectionCard from './components/SectionCard';
import SignaturePad from './components/SignaturePad';

export default function App() {
  // DB States
  const [reports, setReports] = useState<InspectionReport[]>([]);
  const [activeReport, setActiveReport] = useState<InspectionReport | null>(null);
  
  // UI States
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showSavedToast, setShowSavedToast] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load existing reports or seed DB on launch
  useEffect(() => {
    async function initApp() {
      try {
        const storedReports = await getAllReportsFromDB();
        if (storedReports.length > 0) {
          setReports(storedReports);
          
          // Load last updated or first report
          const lastUsedId = localStorage.getItem('last_used_report_id');
          const lastReport = storedReports.find(r => r.id === lastUsedId) || storedReports[0];
          setActiveReport(lastReport);
        } else {
          // No reports, seed an initial template
          const seed = createDefaultReport('Inspection Draft #1');
          await saveReportToDB(seed);
          setReports([seed]);
          setActiveReport(seed);
          localStorage.setItem('last_used_report_id', seed.id);
        }
      } catch (err) {
        console.error('Error initializing database:', err);
        // Fail-safe mock if DB is blocked/unsupported
        const mock = createDefaultReport('Fallback Inspection');
        setReports([mock]);
        setActiveReport(mock);
      }
    }

    initApp();

    // Listen to network changes
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Autosave when activeReport is updated
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (!activeReport) return;

    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }

    setSaveStatus('saving');

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await saveReportToDB(activeReport);
        setSaveStatus('saved');
        const now = new Date();
        setLastSavedTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        
        // Trigger non-intrusive 'Saved' toast notification
        setShowSavedToast(true);
        if (toastTimeoutRef.current) {
          clearTimeout(toastTimeoutRef.current);
        }
        toastTimeoutRef.current = setTimeout(() => {
          setShowSavedToast(false);
        }, 1800);
        
        // Refresh sidebar lists
        const updatedList = await getAllReportsFromDB();
        setReports(updatedList);
      } catch (e) {
        console.error('Autosave failed:', e);
        setSaveStatus('error');
      }
    }, 400); // 400ms debounce

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, [activeReport]);

  // Network Offline Warning Toast
  useEffect(() => {
    if (!isOnline) {
      setSaveStatus('saved'); // Show it still saved locally
    }
  }, [isOnline]);

  if (!activeReport) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Loading inspection report...</span>
        </div>
      </div>
    );
  }

  // --- Callbacks for Report Management ---
  const handleSelectReport = async (id: string) => {
    isFirstLoad.current = true;
    const report = await getReportFromDB(id);
    if (report) {
      setActiveReport(report);
      localStorage.setItem('last_used_report_id', id);
    }
  };

  const handleCreateReport = async (name?: string) => {
    isFirstLoad.current = true;
    const newReport = createDefaultReport(name);
    await saveReportToDB(newReport);
    setReports([newReport, ...reports]);
    setActiveReport(newReport);
    localStorage.setItem('last_used_report_id', newReport.id);
  };

  const handleRenameReport = async (id: string, newName: string) => {
    const report = reports.find(r => r.id === id);
    if (report) {
      const updated = { ...report, name: newName };
      await saveReportToDB(updated);
      setReports(reports.map(r => r.id === id ? updated : r));
      if (activeReport.id === id) {
        setActiveReport(updated);
      }
    }
  };

  const handleDeleteReport = (id: string) => {
    const reportToDelete = reports.find(r => r.id === id);
    const reportName = reportToDelete ? reportToDelete.name : 'this report';

    confirmCustom(
      'Delete Inspection Report',
      `Are you absolutely sure you want to delete "${reportName}"? This action cannot be undone and all recorded observations, photos, and signatures will be permanently lost.`,
      async () => {
        await deleteReportFromDB(id);
        const updatedList = await getAllReportsFromDB();
        setReports(updatedList);
        
        if (activeReport.id === id) {
          isFirstLoad.current = true;
          if (updatedList.length > 0) {
            setActiveReport(updatedList[0]);
            localStorage.setItem('last_used_report_id', updatedList[0].id);
          } else {
            const fresh = createDefaultReport('Inspection Draft #1');
            await saveReportToDB(fresh);
            setReports([fresh]);
            setActiveReport(fresh);
            localStorage.setItem('last_used_report_id', fresh.id);
          }
        }
        setConfirmState(null);
      }
    );
  };

  // --- Callbacks for current activeReport modification ---
  const updateActiveReport = (updates: Partial<typeof activeReport>) => {
    setActiveReport(prev => prev ? { ...prev, ...updates } : null);
  };

  const confirmCustom = (title: string, message: string, onConfirm: () => void) => {
    setConfirmState({
      isOpen: true,
      title,
      message,
      onConfirm
    });
  };

  const handleSectionUpdate = (secIdx: number, updatedSection: Section) => {
    const sections = [...activeReport.sections];
    sections[secIdx] = updatedSection;
    updateActiveReport({ sections });
  };

  const handleAddSection = () => {
    const sections = [...activeReport.sections, createDefaultSection('Hygiene Observation Area')];
    updateActiveReport({ sections });
  };

  const handleRemoveSection = (secIdx: number) => {
    if (activeReport.sections.length === 1) {
      setConfirmState({
        isOpen: true,
        title: "Section Required",
        message: "At least one inspection category section is required. Instead of deleting the only section, you can rename it or reset the report.",
        onConfirm: () => setConfirmState(null)
      });
      return;
    }
    confirmCustom(
      'Delete Section',
      'Are you sure you want to delete this inspection category section and all its observations? This action cannot be undone.',
      () => {
        const sections = [...activeReport.sections];
        sections.splice(secIdx, 1);
        updateActiveReport({ sections });
        setConfirmState(null);
      }
    );
  };

  // PIC signature authentication change
  const handleSignPic = (block: SignOffBlock) => {
    const sigState = { ...activeReport.sigState, pic: block };
    updateActiveReport({ sigState });
  };

  // Verifier signature change
  const handleSignVerifier = (block: SignOffBlock) => {
    const sigState = { ...activeReport.sigState, verifier: block };
    updateActiveReport({ sigState });
  };

  // Reset form with verification
  const handleResetForm = () => {
    confirmCustom(
      'Reset Report Draft',
      'Trigger core form reset? This deletes all current fields, findings, and signatures inside this specific report.',
      () => {
        isFirstLoad.current = true;
        const fresh = createDefaultReport(activeReport.name);
        setActiveReport(fresh);
        setConfirmState(null);
      }
    );
  };

  // PDF print
  const handlePrint = () => {
    window.print();
  };

  // Calculate totals for metrics view
  let totalIssuesCount = 0;
  let openCount = 0;
  let partialCount = 0;
  let closedCount = 0;
  let remediatedCount = 0;

  activeReport.sections.forEach((sec) => {
    sec.issues.forEach((iss) => {
      const hasContent = iss.finding.trim() || iss.suggestedAction.trim() || iss.correctiveAction.text.trim() || iss.photos.length > 0 || iss.correctiveAction.photos.length > 0;
      if (!hasContent) return; // Skip completely empty draft placeholder blocks

      totalIssuesCount++;
      if (iss.status === 'open') openCount++;
      else if (iss.status === 'partial') partialCount++;
      else if (iss.status === 'closed') closedCount++;

      if (iss.correctiveAction.text.trim() || iss.correctiveAction.photos.length > 0) {
        remediatedCount++;
      }
    });
  });

  // Check if report has a signature at the end (either PIC or Verifier) to trigger evaluation locking - disabled per user intent
  const isLocked = false;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col md:flex-row relative">
      
      {/* 1. Report sidebar manager */}
      <ReportSelector
        reports={reports}
        activeReportId={activeReport.id}
        onSelectReport={handleSelectReport}
        onCreateReport={handleCreateReport}
        onRenameReport={handleRenameReport}
        onDeleteReport={handleDeleteReport}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* 2. Primary Workspace Panel */}
      <div className="flex-1 flex flex-col overflow-y-auto max-h-screen">
        
        {/* Top bar header */}
        <header className="bg-white border-b border-slate-200 py-3.5 px-4 md:px-6 sticky top-0 z-30 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 hover:bg-slate-50 text-slate-500 rounded-md cursor-pointer border border-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm font-bold text-slate-800 line-clamp-1 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-emerald-500" />
                {activeReport.name}
              </h1>
              {/* Save indicators */}
              <div className="flex items-center gap-1.5 mt-0.5 select-none leading-none h-4">
                <AnimatePresence mode="wait">
                  {saveStatus === 'saving' ? (
                    <motion.span
                      key="saving-dot"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse relative top-[1px]"
                    />
                  ) : saveStatus === 'error' ? (
                    <motion.span
                      key="error-dot"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      className="w-1.5 h-1.5 rounded-full bg-red-500 relative top-[1px]"
                    />
                  ) : (
                    <motion.span
                      key="saved-dot"
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: [1, 1.4, 1], rotate: 0 }}
                      exit={{ scale: 0 }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                      className="inline-flex items-center justify-center relative top-[0.5px]"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[3.5px]" />
                    </motion.span>
                  )}
                </AnimatePresence>
                <span className="text-[10px] text-slate-400 font-bold tracking-wide">
                  {saveStatus === 'saving' && 'Autosaving changes...'}
                  {saveStatus === 'saved' && (
                    isOnline 
                      ? `Saved successfully ${lastSavedTime ? 'at ' + lastSavedTime : ''}` 
                      : `Saved locally · offline ${lastSavedTime ? 'at ' + lastSavedTime : ''}`
                  )}
                  {saveStatus === 'error' && 'Save failed — Check disk quota!'}
                  {saveStatus === 'idle' && 'Draft matches cloud sync scale'}
                </span>
              </div>
            </div>
          </div>

          {/* Core Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetForm}
              disabled={isLocked}
              className="p-1 px-2 text-[11px] font-semibold text-slate-500 bg-white hover:bg-slate-50 hover:text-red-500 rounded-lg cursor-pointer border border-slate-200 whitespace-nowrap flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-slate-500 disabled:hover:bg-white"
              title={isLocked ? "Unlock evaluation to reset" : "Reset report fields"}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-1 px-2 text-[11px] font-semibold text-slate-500 bg-white hover:bg-slate-50 rounded-lg cursor-pointer border border-slate-200 whitespace-nowrap flex items-center gap-1"
              title="Print document/PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>

            <button
              type="button"
              onClick={() => exportReportToHTML(activeReport)}
              className="p-1 px-2.5 text-[11px] font-bold text-white bg-emerald-500 hover:bg-emerald-600 rounded-lg shadow-xs hover:shadow-sm cursor-pointer whitespace-nowrap flex items-center gap-1 transition-all"
              title="Export report package"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
          </div>
        </header>

        {/* Workspace body */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-4xl mx-full w-full space-y-6">
          
          {/* Offline Notice banner top */}
          {!isOnline && (
            <div className="bg-amber-50 border border-amber-200 flex items-center gap-2.5 p-3 rounded-xl shadow-xs">
              <CloudOff className="w-5 h-5 text-amber-500 flex-shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-amber-800">Inspection Running Offline:</span> Changes will save seamlessly to your local safe slot. Outer exports and sharing options will operate identically.
              </div>
            </div>
          )}

          {/* Evaluation Locked notification banner of standard safety audit */}
          {isLocked && (
            <div className="bg-amber-50 border border-amber-200 flex items-center gap-2.5 p-3 rounded-xl shadow-xs">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 animate-pulse" />
              <div className="text-xs">
                <span className="font-bold text-amber-800">🔒 Evaluation Locked:</span> Sign-off signature has been applied at the end. Editing is disabled. Clear or remove signatures at the bottom to unlock and perform edits.
              </div>
            </div>
          )}

          {/* 3. Summary Statistics Board */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-center shadow-xs">
              <div className="text-2xl font-bold text-slate-800">{totalIssuesCount}</div>
              <div className="text-[10px] text-slate-400 font-bold tracking-wide uppercase mt-0.5">Total Issues</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-center shadow-xs">
              <div className="text-2xl font-bold text-red-500">{openCount}</div>
              <div className="text-[10px] text-slate-400 font-bold tracking-wide uppercase mt-0.5">Open</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-center shadow-xs">
              <div className="text-2xl font-bold text-amber-500">{partialCount}</div>
              <div className="text-[10px] text-slate-400 font-bold tracking-wide uppercase mt-0.5">In Progress</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-center shadow-xs">
              <div className="text-2xl font-bold text-emerald-500">{closedCount}</div>
              <div className="text-[10px] text-slate-400 font-bold tracking-wide uppercase mt-0.5">Closed</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-center col-span-2 sm:col-span-1 shadow-xs">
              <div className="text-2xl font-bold text-sky-550 text-cyan-600">{remediatedCount}</div>
              <div className="text-[10px] text-slate-400 font-bold tracking-wide uppercase mt-0.5">CA Logged</div>
            </div>
          </div>

          {/* 4. Cover Metadata Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Metadata Cover Info</h2>
              <span className="text-[10px] text-slate-400 italic">Pre-populates forms and sign-offs</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Location / Site</label>
                <input
                  type="text"
                  placeholder="Premises name or code..."
                  value={activeReport.location}
                  disabled={isLocked}
                  onChange={(e) => updateActiveReport({ location: e.target.value })}
                  className="text-sm py-2 px-3 bg-slate-50/50 hover:bg-slate-100/30 disabled:opacity-60 disabled:cursor-not-allowed font-medium border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Audit Date</label>
                  <input
                    type="date"
                    value={activeReport.date}
                    disabled={isLocked}
                    onChange={(e) => updateActiveReport({ date: e.target.value })}
                    className="text-sm py-2 px-2.5 bg-slate-50/50 hover:bg-slate-100/30 disabled:opacity-60 disabled:cursor-not-allowed border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 font-medium"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Audit Time</label>
                  <input
                    type="time"
                    value={activeReport.inspectionTime}
                    disabled={isLocked}
                    onChange={(e) => updateActiveReport({ inspectionTime: e.target.value })}
                    className="text-sm py-2 px-2 bg-slate-50/50 hover:bg-slate-100/30 disabled:opacity-60 disabled:cursor-not-allowed border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 font-medium"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lead Inspector Name</label>
                <input
                  type="text"
                  placeholder="Lead inspector printed format..."
                  value={activeReport.inspector}
                  disabled={isLocked}
                  onChange={(e) => updateActiveReport({ inspector: e.target.value })}
                  className="text-sm py-2 px-3 bg-slate-50/50 hover:bg-slate-100/30 disabled:opacity-60 disabled:cursor-not-allowed font-medium border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Opening Attendee / PIC</label>
                <input
                  type="text"
                  placeholder="Store PIC name..."
                  value={activeReport.attendee}
                  disabled={isLocked}
                  onChange={(e) => updateActiveReport({ attendee: e.target.value })}
                  className="text-sm py-2 px-3 bg-slate-50/50 hover:bg-slate-100/30 disabled:opacity-60 disabled:cursor-not-allowed font-medium border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800"
                />
              </div>

              <div className="flex flex-col gap-1 md:col-span-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Closing Meeting Attendees</label>
                <input
                  type="text"
                  placeholder="Names separated by comma..."
                  value={activeReport.closingMeeting}
                  disabled={isLocked}
                  onChange={(e) => updateActiveReport({ closingMeeting: e.target.value })}
                  className="text-sm py-2 px-3 bg-slate-50/50 hover:bg-slate-100/30 disabled:opacity-60 disabled:cursor-not-allowed font-medium border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* 5. Inspection Sheets Sections (Accordion Lists) */}
          <div className="space-y-4">
            {activeReport.sections.map((sec, secIdx) => (
              <SectionCard
                key={sec.id}
                section={sec}
                index={secIdx}
                isLocked={isLocked}
                onUpdate={(updatedSec) => handleSectionUpdate(secIdx, updatedSec)}
                onRemove={() => handleRemoveSection(secIdx)}
                onZoomPhoto={(src) => setZoomImg(src)}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleAddSection}
            disabled={isLocked}
            className={`w-full py-4 border font-bold rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 text-xs uppercase tracking-wider ${
              isLocked 
                ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed' 
                : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/70 hover:border-emerald-300 cursor-pointer'
            }`}
          >
            <Layers className="w-4 h-4 text-emerald-600" />
            Add Inspection Category Section
          </button>

          {/* 6. Signatures Grid & Role Authentications */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="pl-1">
              <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest">Digital Audit Sign-Off</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Both inspector and supervisor authenticate report outcome validity.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* PIC Signature block */}
              <SignaturePad
                block={activeReport.sigState.pic}
                title="Person In Charge"
                badge="PIC"
                badgeClass="badge-pic"
                isLocked={isLocked}
                onChange={handleSignPic}
              />

              {/* Verifier Signature block */}
              <SignaturePad
                block={activeReport.sigState.verifier}
                title="Verified & Evaluated By"
                badge={activeReport.sigState.verifier.role || 'FSS'}
                badgeClass="badge-fss"
                isLocked={isLocked}
                onChange={handleSignVerifier}
                roleSelect={
                  <div className="flex flex-col gap-1 pb-1">
                    <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Professional Role</label>
                    <select
                      value={activeReport.sigState.verifier.role || 'FSS'}
                      disabled={isLocked && activeReport.sigState.verifier.signatureData !== ''}
                      onChange={(e) => handleSignVerifier({ ...activeReport.sigState.verifier, role: e.target.value })}
                      className="text-xs py-1.5 px-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-600 focus:bg-white text-slate-800 font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value="FSS">FSS (Food Safety Supervisor)</option>
                      <option value="Sr FSS">Senior FSS</option>
                      <option value="FSM">FSM (Food Safety Manager)</option>
                      <option value="Sr FSM">Senior FSM</option>
                    </select>
                  </div>
                }
              />
            </div>
          </div>

          {/* 7. Bottom Action / Printable layout info */}
          <div className="bg-emerald-50/50 border border-emerald-250/50 p-5 rounded-xl shadow-xs text-center space-y-3.5">
            <div>
              <h3 className="text-xs font-extrabold text-emerald-800 uppercase tracking-widest">Share Portable Audit Form</h3>
              <p className="text-[11px] text-emerald-700/80 font-semibold max-w-lg mx-auto leading-relaxed mt-1">
                Download the entire evaluation, logs, base64-encoded proof photos, and authentications wrapped in a single robust offline-ready HTML package. Perfect for sharing via WhatsApp, email client, or corporate logs.
              </p>
            </div>

            <div className="flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => exportReportToHTML(activeReport)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-lg shadow-sm hover:shadow-md transition-all uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share HTML Package
              </button>
              
              <button
                type="button"
                onClick={handlePrint}
                className="px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg shadow-sm transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print/PDF Summary
              </button>
            </div>
          </div>

        </main>
      </div>

      {/* 8. Fullscreen Lightbox Overlay */}
      {zoomImg && (
        <div 
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 bg-slate-950/95 backdrop-blur-xs flex items-center justify-center p-4 md:p-8 z-50 animate-fade-in cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomImg(null)}
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 hover:text-white text-slate-300 rounded-full transition-colors cursor-pointer"
            title="Close preview"
          >
            <X className="w-5 h-5" />
          </button>
          
          <img
            src={zoomImg}
            alt="Evaluation evidence Zoomed"
            className="max-h-full max-w-full object-contain rounded shadow-2xl animate-scale-up"
          />
        </div>
      )}

      {/* 9. Floating Success Toast Overlay */}
      <AnimatePresence>
        {showSavedToast && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 24 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 bg-slate-900 border border-slate-800 text-white shadow-xl rounded-full text-xs font-semibold select-none pointer-events-none tracking-wide"
          >
            <span className="w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center">
              <Check className="w-3 h-3 text-slate-950 stroke-[3.5px]" />
            </span>
            <span>Draft automatically synced</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 10. Custom App Confirmation Modal Block */}
      {confirmState?.isOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 text-slate-800 hover:cursor-default"
          onClick={() => {
            if (confirmState.title !== "Section Required") {
              setConfirmState(null);
            }
          }}
        >
          <div 
            className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-800">{confirmState.title}</h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {confirmState.message}
            </p>
            <div className="flex justify-end gap-2.5 mt-5">
              {confirmState.title !== "Section Required" ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmState(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      confirmState.onConfirm();
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-red-500 hover:bg-red-650 rounded-lg cursor-pointer"
                  >
                    Confirm
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmState(null)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-500 hover:bg-emerald-650 rounded-lg cursor-pointer"
                >
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
