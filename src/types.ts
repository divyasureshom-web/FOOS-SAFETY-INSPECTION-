/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Photo {
  data: string; // Base64 image data URL
  size: 'S' | 'M' | 'L' | 'XL';
}

export interface CorrectiveAction {
  text: string;
  responsiblePerson: string;
  timestamp: string; // ISO string
  photos: Photo[];
}

export interface Issue {
  id: number;
  finding: string;
  suggestedAction: string;
  status: 'open' | 'partial' | 'closed';
  photos: Photo[];
  correctiveAction: CorrectiveAction;
}

export interface Section {
  id: number;
  name: string;
  open: boolean;
  issues: Issue[];
}

export interface SignOffBlock {
  name: string;
  date: string;
  role?: string; // e.g. "FSS", "Sr FSS", "FSM", "Sr FSM"
  type: 'drawn' | 'typed' | 'uploaded';
  signatureData: string; // Drawn canvas data URL, typed name, or uploaded image data URL
}

export interface SignOffState {
  pic: SignOffBlock;
  verifier: SignOffBlock;
}

export interface InspectionReport {
  id: string; // Dynamic ID, e.g. uuid or timestamp
  name: string; // e.g. "Inspection at Cafe Central"
  location: string;
  date: string;
  inspectionTime: string;
  inspector: string;
  attendee: string;
  closingMeeting: string;
  sections: Section[];
  sigState: SignOffState;
  createdAt: string;
  updatedAt: string;
}
