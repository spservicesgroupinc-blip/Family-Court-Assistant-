import type { AccountUser, CaseFile, CloudDocumentRecord, StorageBackendMode, Workspace } from '../types';

export interface BackendStatus {
  configured: boolean;
  mode: StorageBackendMode;
  warning?: string;
}

export interface AuthSessionResult {
  mode: StorageBackendMode;
  user: AccountUser;
  cases: Workspace[];
  documents: CloudDocumentRecord[];
  expiresAt?: string;
}

// Keep the session token strictly in JS memory (never in localStorage or sessionStorage).
let memoryToken = '';

export function hasActiveSession(): boolean {
  return Boolean(memoryToken);
}

export function clearMemorySession(): void {
  memoryToken = '';
}

async function callGas<T extends Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }
  const response = await fetch('/api/gas', {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...payload, action }),
  });
  const data = (await response.json().catch(() => null)) as (T & { ok?: boolean; error?: string }) | null;
  if (!response.ok || !data || data.ok === false) {
    throw new Error(data?.error || 'Could not reach account storage. Please try again.');
  }
  return data;
}

export async function fetchBackendStatus(): Promise<BackendStatus> {
  const response = await fetch('/api/gas', { cache: 'no-store' });
  const data = (await response.json().catch(() => null)) as BackendStatus | null;
  if (!response.ok || !data) {
    return { configured: false, mode: 'preview' };
  }
  return {
    configured: Boolean(data.configured),
    mode: data.mode === 'google-apps-script' ? 'google-apps-script' : 'preview',
    warning: data.warning,
  };
}

function safeHttpsUrl(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  try {
    const u = new URL(str);
    return u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function sanitizeUser(user: AccountUser): AccountUser {
  return { ...user, driveFolderUrl: safeHttpsUrl(user.driveFolderUrl) };
}

function sanitizeDocs(docs: unknown): CloudDocumentRecord[] {
  if (!Array.isArray(docs)) return [];
  return docs.map((d) => ({ ...d, driveUrl: safeHttpsUrl((d as CloudDocumentRecord).driveUrl) }));
}

export async function registerAccount(params: {
  email: string;
  username: string;
  displayName?: string;
  password: string;
  initialCase?: Workspace;
}): Promise<AuthSessionResult> {
  const data = await callGas<{
    mode: StorageBackendMode;
    token: string;
    expiresAt: string;
    user: AccountUser;
    cases: Workspace[];
    documents: CloudDocumentRecord[];
  }>('register', params);
  memoryToken = data.token;
  return {
    mode: data.mode,
    user: sanitizeUser(data.user),
    cases: Array.isArray(data.cases) ? data.cases : [],
    documents: sanitizeDocs(data.documents),
    expiresAt: data.expiresAt,
  };
}

export async function loginAccount(params: { email: string; password: string }): Promise<AuthSessionResult> {
  const data = await callGas<{
    mode: StorageBackendMode;
    token: string;
    expiresAt: string;
    user: AccountUser;
    cases: Workspace[];
    documents: CloudDocumentRecord[];
  }>('login', params);
  memoryToken = data.token;
  return {
    mode: data.mode,
    user: sanitizeUser(data.user),
    cases: Array.isArray(data.cases) ? data.cases : [],
    documents: sanitizeDocs(data.documents),
    expiresAt: data.expiresAt,
  };
}

export async function logoutAccount(): Promise<void> {
  try {
    if (memoryToken) {
      await callGas('logout');
    }
  } finally {
    memoryToken = '';
  }
}

export async function syncAccountData(): Promise<{
  mode: StorageBackendMode;
  cases: Workspace[];
  documents: CloudDocumentRecord[];
}> {
  const data = await callGas<{
    mode: StorageBackendMode;
    cases: Workspace[];
    documents: CloudDocumentRecord[];
  }>('getCases');
  return {
    mode: data.mode,
    cases: Array.isArray(data.cases) ? data.cases : [],
    documents: sanitizeDocs(data.documents),
  };
}

export async function saveCaseToCloud(workspace: Workspace): Promise<{
  caseId: string;
  driveJsonFileId: string;
  driveUrl: string;
  updatedAt: string;
}> {
  const data = await callGas<{
    caseRecord: { caseId: string; driveJsonFileId: string; driveUrl: string; updatedAt: string };
  }>('saveCase', { workspace });
  return { ...data.caseRecord, driveUrl: safeHttpsUrl(data.caseRecord?.driveUrl) };
}

export async function deleteCaseFromCloud(caseId: string): Promise<void> {
  await callGas('deleteCase', { caseId });
}

export async function uploadDocumentToCloud(params: {
  caseId: string;
  document: CaseFile;
  base64Data?: string;
}): Promise<CloudDocumentRecord> {
  const data = await callGas<{ document: CloudDocumentRecord }>('uploadDocument', params);
  return { ...data.document, driveUrl: safeHttpsUrl(data.document?.driveUrl) };
}

export async function deleteDocumentFromCloud(docId: string): Promise<void> {
  await callGas('deleteDocument', { docId });
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file for Google Drive upload.'));
    reader.readAsDataURL(file);
  });
}

export function validateAuthInputs(params: {
  mode: 'login' | 'register';
  email: string;
  username?: string;
  password: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const email = params.email.trim();
  if (!email) {
    errors.email = params.mode === 'register' ? 'Enter your email address.' : 'Enter your email or username.';
  } else if (params.mode === 'register' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address (for example, alex@example.com).';
  }

  if (params.mode === 'register') {
    const username = (params.username ?? '').trim();
    if (!username) {
      errors.username = 'Choose a username.';
    } else if (!/^[A-Za-z0-9_-]{3,32}$/.test(username)) {
      errors.username = 'Use 3–32 letters, numbers, underscores, or hyphens.';
    }
  }

  if (!params.password) {
    errors.password = 'Enter your password.';
  } else if (params.mode === 'register' && params.password.length < 8) {
    errors.password = 'Use at least 8 characters so your account stays protected.';
  }

  return errors;
}
