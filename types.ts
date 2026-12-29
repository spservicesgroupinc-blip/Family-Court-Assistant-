export interface CaseFile {
  id: string;
  name: string;
  type: string;
  content: string; // Storing content as string for this demo
  dateAdded: number;
  summary?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  isThinking?: boolean;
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