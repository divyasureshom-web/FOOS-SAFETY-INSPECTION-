/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { InspectionReport, Section, Issue, Photo } from '../types';

const DB_NAME = 'food_safety_inspection_db';
const STORE_NAME = 'reports';
const DB_VERSION = 1;

/**
 * Open the IndexedDB database
 */
export function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to open database'));
    };
  });
}

/**
 * Save a report in IndexedDB
 */
export async function saveReportToDB(report: InspectionReport): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    // Set updated timestamp
    report.updatedAt = new Date().toISOString();
    
    const request = store.put(report);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to save report'));
    };
  });
}

/**
 * Retrieve a single report by ID
 */
export async function getReportFromDB(id: string): Promise<InspectionReport | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      resolve(request.result || null);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to load report'));
    };
  });
}

/**
 * Get all reports from the store
 */
export async function getAllReportsFromDB(): Promise<InspectionReport[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to load all reports'));
    };
  });
}

/**
 * Delete a report from the database
 */
export async function deleteReportFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to delete report'));
    };
  });
}

/**
 * Generates a unique, incremental ID for issues and sections in a report session
 */
export function generateUniqueId(): number {
  return Math.floor(Math.random() * 10000000) + Date.now();
}

/**
 * Creates an empty, brand new issue item
 */
export function createDefaultIssue(): Issue {
  return {
    id: generateUniqueId(),
    finding: '',
    suggestedAction: '',
    status: 'open',
    photos: [],
    correctiveAction: {
      text: '',
      responsiblePerson: '',
      timestamp: '',
      photos: []
    }
  };
}

/**
 * Creates an empty section with 1 default issue
 */
export function createDefaultSection(name: string = ''): Section {
  return {
    id: generateUniqueId(),
    name,
    open: true,
    issues: [createDefaultIssue()]
  };
}

/**
 * Create a fresh report entity
 */
export function createDefaultReport(customName?: string): InspectionReport {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const dateString = `${year}-${month}-${day}`;

  const hours = String(today.getHours()).padStart(2, '0');
  const minutes = String(today.getMinutes()).padStart(2, '0');
  const timeString = `${hours}:${minutes}`;

  const currentId = `report-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  return {
    id: currentId,
    name: customName || `Report ${dateString} ${timeString}`,
    location: '',
    date: dateString,
    inspectionTime: timeString,
    inspector: '',
    attendee: '',
    closingMeeting: '',
    sections: [createDefaultSection('General Inspection')],
    sigState: {
      pic: {
        name: '',
        date: dateString,
        type: 'drawn',
        signatureData: ''
      },
      verifier: {
        name: '',
        date: dateString,
        role: 'FSS',
        type: 'drawn',
        signatureData: ''
      }
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
