export interface CaseFile {
  id: string;
  name: string;
  type: string;
  content: string;
  dateAdded: number;
  warning?: string;
  origin?: 'upload' | 'ai';
  model?: string;
  references?: string;
  reviewed?: boolean;
  driveFileId?: string;
  driveUrl?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  model?: string;
  references?: string;
  citations?: string[]; // URLs from grounding
}

export interface UserProfile {
  fullName: string;
  opponentName: string;
  causeNumber: string;
  children: string;
  county: string;
  role: 'Petitioner' | 'Respondent';
}

export type ViewMode = 'dashboard' | 'assistant' | 'research' | 'drafting' | 'files' | 'profile' | 'account';

export type StorageBackendMode = 'google-apps-script' | 'preview';

export interface AccountUser {
  userId: string;
  email: string;
  username: string;
  displayName: string;
  driveFolderId: string;
  driveFolderUrl: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface CloudDocumentRecord {
  docId: string;
  caseId: string;
  name: string;
  docType: string;
  driveFileId: string;
  driveUrl: string;
  mimeType: string;
  sizeBytes: number;
  wordCount: number;
  dateAdded: number;
  origin?: string;
}

export interface ResearchResult {
  query: string;
  answer: string;
  sources: { title: string; uri: string }[];
}
export interface CaseNote {
  id: string;
  kind: string;
  text: string;
  date: string;
  source?: string;
  page?: number;
  quote?: string;
  confirmed: boolean;
}
export type Situation = 'divorced' | 'divorcing' | 'unmarried' | 'conflict';
export interface Workspace {
  id: string;
  name: string;
  situation?: Situation;
  revision: number;
  files: CaseFile[];
  profile: UserProfile;
  notes: CaseNote[];
  messages: ChatMessage[];
}

export interface Room {
  id: string;
  owner: string;
  guest: string;
  title: string;
  state: 'pending' | 'active' | 'revoked' | 'declined' | 'closed';
  expires: number;
  revision: number;
  messages: { by: string; text: string; at: number }[];
  consents: string[];
  terms: { by: string; text: string }[];
  draft: string;
  version: number;
  approvals: string[];
  agreements: { version: number; text: string; at: number }[];
  suggestion: string;
}
