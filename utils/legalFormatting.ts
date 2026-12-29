import { CaseFile, UserProfile } from '../types';

export interface CaptionLines {
  stateLine: string;
  countyLine: string;
  courtLine: string;
  petitionerLine: string;
  respondentLine: string;
  causeNumberLine: string;
  childrenLine: string | null;
}

export interface ProfileCompleteness {
  filledCount: number;
  totalRequired: number;
  percentage: number;
  isComplete: boolean;
  missingFields: string[];
}

export type MarkdownBlock =
  | { type: 'h1' | 'h2' | 'h3'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'p'; text: string };

export interface InlineSegment {
  text: string;
  bold: boolean;
}

export type FileCategoryFilter = 'All' | 'Evidence' | 'Motion' | 'Research' | 'Proposal';

export interface MotionValidationResult {
  isValid: boolean;
  topicError: string | null;
  instructionsError: string | null;
}

export function buildIndianaCaption(profile: UserProfile): CaptionLines {
  const countyClean = profile.county.trim().toUpperCase();
  const countyDisplay = countyClean || '[COUNTY]';

  const userName = profile.fullName.trim() || '[YOUR FULL NAME]';
  const opponentName = profile.opponentName.trim() || '[OPPOSING PARTY NAME]';

  const petitioner = profile.role === 'Petitioner' ? userName : opponentName;
  const respondent = profile.role === 'Respondent' ? userName : opponentName;
  const causeNumber = profile.causeNumber.trim() || '[CAUSE NUMBER]';
  const children = profile.children.trim();

  return {
    stateLine: 'STATE OF INDIANA',
    countyLine: `COUNTY OF ${countyDisplay}`,
    courtLine: countyClean
      ? `IN THE ${countyClean} CIRCUIT / SUPERIOR COURT`
      : 'IN THE [COUNTY] CIRCUIT / SUPERIOR COURT',
    petitionerLine: `${petitioner}, Petitioner,`,
    respondentLine: `${respondent}, Respondent.`,
    causeNumberLine: `CAUSE NO. ${causeNumber}`,
    childrenLine: children ? `Minor Child(ren): ${children}` : null,
  };
}

export function getProfileCompleteness(profile: UserProfile): ProfileCompleteness {
  const required: { label: string; value: string }[] = [
    { label: 'Full Name', value: profile.fullName },
    { label: 'Opposing Party', value: profile.opponentName },
    { label: 'Cause Number', value: profile.causeNumber },
    { label: 'County', value: profile.county },
  ];

  const missingFields = required
    .filter((item) => item.value.trim().length === 0)
    .map((item) => item.label);

  const filledCount = required.length - missingFields.length;
  const percentage = Math.round((filledCount / required.length) * 100);

  return {
    filledCount,
    totalRequired: required.length,
    percentage,
    isComplete: missingFields.length === 0,
    missingFields,
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function normalizeFileCategory(type: string): Exclude<FileCategoryFilter, 'All'> {
  const normalized = type.toLowerCase();
  if (normalized.includes('motion') || normalized.includes('pleading')) return 'Motion';
  if (normalized.includes('research')) return 'Research';
  if (normalized.includes('proposal') || normalized.includes('settlement')) return 'Proposal';
  return 'Evidence';
}

export function filterCaseFiles(
  files: CaseFile[],
  query: string,
  category: FileCategoryFilter
): CaseFile[] {
  const cleanQuery = query.trim().toLowerCase();
  return files.filter((file) => {
    const matchesCategory =
      category === 'All' || normalizeFileCategory(file.type) === category;
    if (!matchesCategory) return false;
    if (!cleanQuery) return true;
    return (
      file.name.toLowerCase().includes(cleanQuery) ||
      file.type.toLowerCase().includes(cleanQuery) ||
      file.content.toLowerCase().includes(cleanQuery)
    );
  });
}

export function parseInlineBold(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const regex = /\*\*(.*?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), bold: false });
    }
    segments.push({ text: match[1], bold: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), bold: false });
  }

  return segments.length > 0 ? segments : [{ text, bold: false }];
}

export function parseLegalMarkdown(raw: string): MarkdownBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let currentList: string[] = [];
  let currentParagraph: string[] = [];

  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      blocks.push({ type: 'p', text: currentParagraph.join(' ').trim() });
      currentParagraph = [];
    }
  };

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'ul', items: [...currentList] });
      currentList = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
    } else if (trimmed.startsWith('## ')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
    } else if (trimmed.startsWith('# ')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'h1', text: trimmed.slice(2).trim() });
    } else if (/^[-*]\s+/.test(trimmed)) {
      flushParagraph();
      currentList.push(trimmed.replace(/^[-*]\s+/, '').trim());
    } else {
      flushList();
      currentParagraph.push(trimmed);
    }
  }

  flushParagraph();
  flushList();

  return blocks;
}

export function validateMotionDraftInput(
  topic: string,
  instructions: string
): MotionValidationResult {
  const topicError =
    topic.trim().length < 4
      ? 'Enter a specific motion title (for example, Verified Motion to Modify Parenting Time).'
      : null;

  const instructionsError =
    instructions.trim().length < 15
      ? 'Provide the key factual background and the exact order you are requesting from the court.'
      : null;

  return {
    isValid: !topicError && !instructionsError,
    topicError,
    instructionsError,
  };
}

export const SEED_CASE_FILES: CaseFile[] = [
  {
    id: 'seed-iptg-2024',
    name: 'Indiana Parenting Time Guidelines — Reference Notes.txt',
    type: 'Research',
    dateAdded: new Date('2026-12-10T14:30:00Z').getTime(),
    content: `INDIANA PARENTING TIME GUIDELINES — KEY REFERENCE PROVISIONS

Section I. General Rules Applicable to Parenting Time
1. Communications: Both parents shall keep each other advised of current residence addresses, telephone numbers, and email addresses. Reasonable telephone and electronic communication with the child shall not be unreasonably withheld.
2. Opportunity for Additional Parenting Time (Right of First Refusal): When it becomes necessary that a child be cared for by a person other than a parent or a responsible household family member, the parent needing childcare shall first offer the other parent the opportunity for additional parenting time if providing care is practical considering time and distance.
3. Exchanges & Punctuality: Parents shall arrive promptly for scheduled exchanges and maintain calm, child-focused communication during transitions.

Section II. Specific Parenting Time Provisions (Children Age 5 and Older)
- Regular Parenting Time: Alternating weekends from Friday at 6:00 P.M. until Sunday at 6:00 P.M., plus one evening per week for up to four hours.
- Holiday Schedule: Major holidays alternate annually unless modified by written agreement or court order.
- Extended Summer Parenting Time: One-half of the summer vacation, with notice of dates provided by April 1 each calendar year.

Statutory Cross-Reference: Indiana Code IC 31-17-4-1 & IC 31-17-4-2 (Modification of Parenting Time Orders).`,
  },
  {
    id: 'seed-exchange-log',
    name: 'Parenting Time Exchange & Communication Log.txt',
    type: 'Text File',
    dateAdded: new Date('2026-12-18T09:15:00Z').getTime(),
    content: `CHRONOLOGICAL EXCHANGE & COMMUNICATION LOG (SAMPLE RECORD)

Nov 14, 2026 — 6:00 PM: Scheduled Friday exchange at school pickup. Completed on time without incident.
Nov 21, 2026 — 5:42 PM: Written message sent requesting confirmation of Thanksgiving exchange window per Section II(F) holiday rotation. No response until Nov 24 at 8:15 PM.
Dec 04, 2026 — 6:00 PM: Friday pickup delayed by 45 minutes due to unannounced schedule change. Child was ready at 6:45 PM; makeup time requested in writing via BIFF format.
Dec 12, 2026 — 10:00 AM: Sent written proposal for winter break exchange times and pediatrician appointment coordination.

Note: Replace or delete these sample records once you upload your own PDF, Word, or text case files.`,
  },
];
