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

export type ViewMode = 'dashboard' | 'assistant' | 'research' | 'drafting' | 'files' | 'profile';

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
export interface Workspace {
  id: string;
  name: string;
  revision: number;
  files: CaseFile[];
  profile: UserProfile;
  notes: CaseNote[];
  messages: ChatMessage[];
}
