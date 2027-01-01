import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { AccountUser, CloudDocumentRecord, StorageBackendMode, Workspace } from '../types';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 14 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_CASES_PER_USER = 50;

export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzoDyebRjjw1mwDyyzJId8zuqOqLfmP9e01fkhU61RWSjWxb2RmQnlhd7fO_-bywrAj/exec';

const ALLOWED_ACTIONS = new Set([
  'ping',
  'register',
  'login',
  'logout',
  'me',
  'getCases',
  'saveCase',
  'deleteCase',
  'uploadDocument',
  'deleteDocument',
  'saveProfile',
]);

/**
 * Validates that an Apps Script Web App URL targets Google's official Apps Script host only,
 * blocking SSRF against private networks, loopback addresses, or arbitrary external domains.
 */
export function validateAppsScriptUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('APPS_SCRIPT_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('APPS_SCRIPT_URL must use https://.');
  }
  if (parsed.hostname.toLowerCase() !== 'script.google.com') {
    throw new Error('APPS_SCRIPT_URL must point to script.google.com.');
  }
  if (!/^\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)$/.test(parsed.pathname)) {
    throw new Error('APPS_SCRIPT_URL must be a deployed Apps Script /macros/s/.../exec endpoint.');
  }
  return parsed;
}

/**
 * Escapes values starting with spreadsheet formula trigger characters to block formula injection.
 */
export function sanitizeSheetCell(value: unknown): string {
  const str = String(value ?? '');
  return /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

export function normalizeEmail(email: unknown): string {
  return String(email ?? '').trim().toLowerCase();
}

export function normalizeUsername(username: unknown): string {
  return String(username ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

export function validateEmail(email: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validateUsername(username: string): string | null {
  if (!/^[a-z0-9_-]{3,32}$/.test(username)) {
    return 'Username must be 3–32 letters, numbers, underscores, or hyphens.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  return null;
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function hashPasswordScrypt(password: string, salt: string): string {
  return scryptSync(password, salt, 32).toString('hex');
}

function verifyPasswordScrypt(password: string, salt: string, expectedHex: string): boolean {
  const actual = scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function extractBearerToken(request: Request): string {
  const header = request.headers.get('authorization') ?? '';
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

function json(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function safeFileName(name: string): string {
  return String(name || 'document')
    .replace(/[^A-Za-z0-9._\- ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 100);
}

export interface GasMirrorStore {
  register(payload: Record<string, unknown>): Record<string, unknown>;
  login(payload: Record<string, unknown>): Record<string, unknown>;
  logout(token: string): Record<string, unknown>;
  me(token: string): Record<string, unknown>;
  getCases(token: string): Record<string, unknown>;
  saveCase(token: string, payload: Record<string, unknown>): Record<string, unknown>;
  deleteCase(token: string, payload: Record<string, unknown>): Record<string, unknown>;
  uploadDocument(token: string, payload: Record<string, unknown>): Record<string, unknown>;
  deleteDocument(token: string, payload: Record<string, unknown>): Record<string, unknown>;
  saveProfile(token: string, payload: Record<string, unknown>): Record<string, unknown>;
  close(): void;
}

/**
 * Local SQLite mirror replicating the exact Google Sheets + Google Drive data model
 * of apps-script/Code.gs so every flow is testable before deploying to Google Apps Script.
 */
export async function createGasMirrorStore(dbPath: string): Promise<GasMirrorStore> {
  const { DatabaseSync } = await import('node:sqlite');
  const db: DatabaseSync = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS gas_users (
      user_id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      drive_folder_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );
    CREATE TABLE IF NOT EXISTS gas_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS gas_cases (
      case_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      situation TEXT NOT NULL DEFAULT '',
      revision INTEGER NOT NULL DEFAULT 0,
      drive_json_file_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS gas_documents (
      doc_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      case_id TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      drive_file_id TEXT NOT NULL,
      drive_url TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'text/plain',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      word_count INTEGER NOT NULL DEFAULT 0,
      date_added INTEGER NOT NULL,
      origin TEXT NOT NULL DEFAULT 'upload'
    );
  `);

  function mapUser(row: Record<string, unknown>): AccountUser {
    return {
      userId: String(row.user_id),
      email: String(row.email),
      username: String(row.username),
      displayName: String(row.display_name),
      driveFolderId: String(row.drive_folder_id),
      driveFolderUrl: '',
      createdAt: String(row.created_at),
      lastLoginAt: String(row.last_login_at),
    };
  }

  function loadUserCases(userId: string): Workspace[] {
    const rows = db
      .prepare('SELECT payload_json FROM gas_cases WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId) as { payload_json: string }[];
    return rows.flatMap((r) => {
      try {
        return [JSON.parse(r.payload_json) as Workspace];
      } catch {
        return [];
      }
    });
  }

  function loadUserDocs(userId: string): CloudDocumentRecord[] {
    const rows = db
      .prepare('SELECT * FROM gas_documents WHERE user_id = ? ORDER BY date_added DESC')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      docId: String(r.doc_id),
      caseId: String(r.case_id),
      name: String(r.name),
      docType: String(r.doc_type),
      driveFileId: String(r.drive_file_id),
      driveUrl: String(r.drive_url),
      mimeType: String(r.mime_type),
      sizeBytes: Number(r.size_bytes),
      wordCount: Number(r.word_count),
      dateAdded: Number(r.date_added),
      origin: String(r.origin),
    }));
  }

  function createSessionRow(userId: string, email: string) {
    const token = randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(token);
    const now = Date.now();
    const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
    db.prepare(
      'INSERT INTO gas_sessions (token_hash, user_id, email, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(tokenHash, userId, email, expiresAt, new Date(now).toISOString());
    return { token, expiresAt };
  }

  function requireAuth(token: string): AccountUser {
    if (!token) throw new Error('Sign in required.');
    const tokenHash = sha256Hex(token);
    const sess = db
      .prepare('SELECT user_id, expires_at FROM gas_sessions WHERE token_hash = ?')
      .get(tokenHash) as { user_id: string; expires_at: string } | undefined;
    if (!sess) throw new Error('Invalid or expired session. Please sign in again.');
    if (Date.parse(sess.expires_at) < Date.now()) {
      db.prepare('DELETE FROM gas_sessions WHERE token_hash = ?').run(tokenHash);
      throw new Error('Session expired. Please sign in again.');
    }
    const userRow = db
      .prepare("SELECT * FROM gas_users WHERE user_id = ? AND status != 'disabled'")
      .get(sess.user_id) as Record<string, unknown> | undefined;
    if (!userRow) throw new Error('Account not found.');
    return mapUser(userRow);
  }

  function upsertCase(userId: string, workspace: Record<string, unknown>) {
    const caseId = String(workspace.id ?? '').trim();
    if (!caseId) throw new Error('Missing case ID.');

    const existing = db.prepare('SELECT user_id, drive_json_file_id FROM gas_cases WHERE case_id = ?').get(caseId) as
      | { user_id: string; drive_json_file_id: string }
      | undefined;
    if (existing && existing.user_id !== userId) {
      throw new Error('Case ID belongs to another account.');
    }

    if (!existing) {
      const countRow = db.prepare('SELECT COUNT(*) as cnt FROM gas_cases WHERE user_id = ?').get(userId) as {
        cnt: number;
      };
      if (countRow.cnt >= MAX_CASES_PER_USER) {
        throw new Error('Case limit reached for this account.');
      }
    }

    const now = new Date().toISOString();
    const driveJsonFileId = existing?.drive_json_file_id || `preview-case-${randomUUID().slice(0, 12)}`;
    const normalized = {
      id: caseId,
      name: String(workspace.name || 'My case').slice(0, 120),
      situation: workspace.situation ? String(workspace.situation) : undefined,
      revision: Number(workspace.revision || 0),
      profile: workspace.profile || {},
      notes: Array.isArray(workspace.notes) ? workspace.notes : [],
      messages: Array.isArray(workspace.messages) ? workspace.messages : [],
      files: Array.isArray(workspace.files) ? workspace.files : [],
    };
    const payloadJson = JSON.stringify(normalized);

    if (existing) {
      db.prepare(
        'UPDATE gas_cases SET name = ?, situation = ?, revision = ?, payload_json = ?, updated_at = ? WHERE case_id = ? AND user_id = ?',
      ).run(normalized.name, normalized.situation ?? '', normalized.revision, payloadJson, now, caseId, userId);
    } else {
      db.prepare(
        'INSERT INTO gas_cases (case_id, user_id, name, situation, revision, drive_json_file_id, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        caseId,
        userId,
        normalized.name,
        normalized.situation ?? '',
        normalized.revision,
        driveJsonFileId,
        payloadJson,
        now,
      );
    }

    return {
      caseId,
      name: normalized.name,
      revision: normalized.revision,
      driveJsonFileId,
      driveUrl: '',
      updatedAt: now,
    };
  }

  return {
    register(payload) {
      const email = normalizeEmail(payload.email);
      const username = normalizeUsername(payload.username || email.split('@')[0]);
      const displayName = String(payload.displayName || username).trim().slice(0, 80);
      const password = String(payload.password ?? '');

      const emailErr = validateEmail(email);
      if (emailErr) return { ok: false, error: emailErr };
      const userErr = validateUsername(username);
      if (userErr) return { ok: false, error: userErr };
      const passErr = validatePassword(password);
      if (passErr) return { ok: false, error: passErr };

      const dupEmail = db.prepare('SELECT 1 FROM gas_users WHERE email = ?').get(email);
      if (dupEmail) {
        return { ok: false, error: 'An account with this email already exists. Try signing in instead.' };
      }
      const dupUsername = db.prepare('SELECT 1 FROM gas_users WHERE username = ?').get(username);
      if (dupUsername) {
        return { ok: false, error: 'That username is already taken. Please choose another.' };
      }

      const userId = randomUUID();
      const salt = randomBytes(16).toString('hex');
      const passwordHash = hashPasswordScrypt(password, salt);
      const driveFolderId = `preview-folder-${safeFileName(username)}-${userId.slice(0, 8)}`;
      const now = new Date().toISOString();

      db.prepare(
        'INSERT INTO gas_users (user_id, email, username, display_name, password_hash, salt, drive_folder_id, created_at, last_login_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(userId, email, username, displayName, passwordHash, salt, driveFolderId, now, now, 'active');

      if (payload.initialCase && typeof payload.initialCase === 'object') {
        upsertCase(userId, payload.initialCase as Record<string, unknown>);
      }

      const session = createSessionRow(userId, email);
      const user: AccountUser = {
        userId,
        email,
        username,
        displayName,
        driveFolderId,
        driveFolderUrl: '',
        createdAt: now,
        lastLoginAt: now,
      };

      return {
        ok: true,
        mode: 'preview' as StorageBackendMode,
        token: session.token,
        expiresAt: session.expiresAt,
        user,
        cases: loadUserCases(userId),
        documents: loadUserDocs(userId),
      };
    },

    login(payload) {
      const identifier = String(payload.email || payload.identifier || payload.username || '')
        .trim()
        .toLowerCase();
      const password = String(payload.password ?? '');
      if (!identifier || !password) {
        return { ok: false, error: 'Enter both your email (or username) and password.' };
      }

      const row = db
        .prepare("SELECT * FROM gas_users WHERE (email = ? OR username = ?) AND status != 'disabled'")
        .get(identifier, identifier) as Record<string, unknown> | undefined;

      if (!row || !verifyPasswordScrypt(password, String(row.salt), String(row.password_hash))) {
        return { ok: false, error: 'Invalid email/username or password.' };
      }

      const now = new Date().toISOString();
      db.prepare('UPDATE gas_users SET last_login_at = ? WHERE user_id = ?').run(now, String(row.user_id));

      const session = createSessionRow(String(row.user_id), String(row.email));
      const user = mapUser({ ...row, last_login_at: now });

      return {
        ok: true,
        mode: 'preview' as StorageBackendMode,
        token: session.token,
        expiresAt: session.expiresAt,
        user,
        cases: loadUserCases(user.userId),
        documents: loadUserDocs(user.userId),
      };
    },

    logout(token) {
      if (token) {
        db.prepare('DELETE FROM gas_sessions WHERE token_hash = ?').run(sha256Hex(token));
      }
      return { ok: true };
    },

    me(token) {
      const user = requireAuth(token);
      return {
        ok: true,
        mode: 'preview' as StorageBackendMode,
        user,
        cases: loadUserCases(user.userId),
        documents: loadUserDocs(user.userId),
      };
    },

    getCases(token) {
      const user = requireAuth(token);
      return {
        ok: true,
        mode: 'preview' as StorageBackendMode,
        cases: loadUserCases(user.userId),
        documents: loadUserDocs(user.userId),
      };
    },

    saveCase(token, payload) {
      const user = requireAuth(token);
      const workspace = (payload.workspace || payload.caseData) as Record<string, unknown> | undefined;
      if (!workspace || typeof workspace !== 'object' || !workspace.id) {
        return { ok: false, error: 'Missing case workspace payload.' };
      }
      const caseRecord = upsertCase(user.userId, workspace);
      return { ok: true, mode: 'preview' as StorageBackendMode, caseRecord };
    },

    deleteCase(token, payload) {
      const user = requireAuth(token);
      const caseId = String(payload.caseId ?? '').trim();
      if (!caseId) return { ok: false, error: 'Missing caseId.' };
      const info = db
        .prepare('DELETE FROM gas_cases WHERE case_id = ? AND user_id = ?')
        .run(caseId, user.userId);
      if (info.changes === 0) return { ok: false, error: 'Case not found.' };
      return { ok: true };
    },

    uploadDocument(token, payload) {
      const user = requireAuth(token);
      const doc = payload.document as Record<string, unknown> | undefined;
      if (!doc || typeof doc !== 'object' || !doc.id || !doc.name) {
        return { ok: false, error: 'Missing document metadata.' };
      }

      const docId = String(doc.id).trim();
      const caseId = String(payload.caseId || doc.caseId || '').trim();
      const name = String(doc.name).slice(0, 140);
      const docType = String(doc.type || 'Evidence').slice(0, 60);
      const content = String(doc.content || '');
      const mimeType = String(doc.mimeType || 'text/plain').slice(0, 120);
      const base64Data = typeof payload.base64Data === 'string' ? payload.base64Data : '';

      let sizeBytes = Buffer.byteLength(content, 'utf8');
      if (base64Data) {
        const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
        if (estimatedBytes > MAX_DOCUMENT_BYTES) {
          return { ok: false, error: 'Document exceeds 10 MB upload limit.' };
        }
        sizeBytes = estimatedBytes;
      }

      const existing = db.prepare('SELECT user_id FROM gas_documents WHERE doc_id = ?').get(docId) as
        | { user_id: string }
        | undefined;
      if (existing && existing.user_id !== user.userId) {
        return { ok: false, error: 'Document ID belongs to another account.' };
      }

      const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
      const dateAdded = Number(doc.dateAdded || Date.now());
      const driveFileId = `preview-doc-${randomUUID().slice(0, 12)}`;
      const origin = String(doc.origin || 'upload');

      db.prepare(
        `INSERT INTO gas_documents (doc_id, user_id, case_id, name, doc_type, drive_file_id, drive_url, mime_type, size_bytes, word_count, date_added, origin)
         VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?)
         ON CONFLICT(doc_id) DO UPDATE SET
           case_id = excluded.case_id,
           name = excluded.name,
           doc_type = excluded.doc_type,
           mime_type = excluded.mime_type,
           size_bytes = excluded.size_bytes,
           word_count = excluded.word_count,
           date_added = excluded.date_added`,
      ).run(docId, user.userId, caseId, name, docType, driveFileId, mimeType, sizeBytes, wordCount, dateAdded, origin);

      return {
        ok: true,
        mode: 'preview' as StorageBackendMode,
        document: {
          docId,
          caseId,
          name,
          docType,
          driveFileId,
          driveUrl: '',
          mimeType,
          sizeBytes,
          wordCount,
          dateAdded,
          origin,
        },
      };
    },

    deleteDocument(token, payload) {
      const user = requireAuth(token);
      const docId = String(payload.docId ?? '').trim();
      if (!docId) return { ok: false, error: 'Missing docId.' };
      db.prepare('DELETE FROM gas_documents WHERE doc_id = ? AND user_id = ?').run(docId, user.userId);
      return { ok: true };
    },

    saveProfile(token, payload) {
      const user = requireAuth(token);
      const displayName = String(payload.displayName || user.displayName).trim().slice(0, 80);
      db.prepare('UPDATE gas_users SET display_name = ? WHERE user_id = ?').run(displayName, user.userId);
      return { ok: true, displayName };
    },

    close() {
      db.close();
    },
  };
}

export interface GasHandlerOptions {
  appsScriptUrl?: string;
  appsScriptSecret?: string;
  mirror?: GasMirrorStore;
  trusted?: (request: Request) => boolean;
}

/**
 * Server route handler for /api/gas.
 * Proxies to Google Apps Script when APPS_SCRIPT_URL is configured; otherwise runs the local
 * SQLite mirror with identical schema and auth guarantees for instant preview & testing.
 */
export function gasHandler(options: GasHandlerOptions) {
  const configuredUrl = (options.appsScriptUrl ?? '').trim();
  let validatedUrl: URL | null = null;
  let configError = '';

  if (configuredUrl) {
    try {
      validatedUrl = validateAppsScriptUrl(configuredUrl);
    } catch (err) {
      configError = err instanceof Error ? err.message : 'Invalid APPS_SCRIPT_URL.';
    }
  }

  return async function handle(request: Request): Promise<Response> {
    if (request.method === 'GET') {
      return json({
        ok: true,
        configured: Boolean(validatedUrl),
        mode: validatedUrl ? 'google-apps-script' : 'preview',
        ...(configError ? { warning: configError } : {}),
      });
    }

    if (request.method !== 'POST') {
      return json({ ok: false, error: 'Method not allowed.' }, 405);
    }

    if (options.trusted && !options.trusted(request)) {
      return json({ ok: false, error: 'Untrusted request origin.' }, 403);
    }

    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return json({ ok: false, error: 'Request payload too large (10 MB max per document).' }, 413);
    }

    let body: Record<string, unknown>;
    try {
      const raw = await request.text();
      if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
        return json({ ok: false, error: 'Request payload too large.' }, 413);
      }
      body = JSON.parse(raw || '{}');
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return json({ ok: false, error: 'Invalid JSON request body.' }, 400);
      }
    } catch {
      return json({ ok: false, error: 'Malformed JSON body.' }, 400);
    }

    const action = String(body.action ?? '').trim();
    if (!ALLOWED_ACTIONS.has(action)) {
      return json({ ok: false, error: `Unsupported action "${action}".` }, 400);
    }

    const token = extractBearerToken(request);

    // Live Google Apps Script mode
    if (validatedUrl) {
      try {
        const outbound: Record<string, unknown> = {
          ...body,
          action,
          ...(token ? { token } : {}),
          ...(options.appsScriptSecret ? { secret: options.appsScriptSecret } : {}),
        };
        const upstream = await fetch(validatedUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(outbound),
          redirect: 'follow',
        });
        const text = await upstream.text();
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
        if (!upstream.ok || !parsed) {
          return json(
            {
              ok: false,
              error: 'Google Apps Script did not return valid JSON. Confirm your Web App is deployed with access set to Anyone.',
            },
            502,
          );
        }
        const status = parsed.ok === false ? (String(parsed.error || '').includes('Sign in') ? 401 : 400) : 200;
        return json(parsed, status);
      } catch {
        return json({ ok: false, error: 'Could not reach Google Apps Script. Check your deployment URL and try again.' }, 502);
      }
    }

    // Local preview mirror mode
    if (!options.mirror) {
      return json(
        {
          ok: false,
          error: configError || 'Set APPS_SCRIPT_URL in server environment variables to connect Google Sheets & Drive.',
        },
        503,
      );
    }

    try {
      let result: Record<string, unknown>;
      switch (action) {
        case 'ping':
          result = { ok: true, mode: 'preview' };
          break;
        case 'register':
          result = options.mirror.register(body);
          break;
        case 'login':
          result = options.mirror.login(body);
          break;
        case 'logout':
          result = options.mirror.logout(token);
          break;
        case 'me':
          result = options.mirror.me(token);
          break;
        case 'getCases':
          result = options.mirror.getCases(token);
          break;
        case 'saveCase':
          result = options.mirror.saveCase(token, body);
          break;
        case 'deleteCase':
          result = options.mirror.deleteCase(token, body);
          break;
        case 'uploadDocument':
          result = options.mirror.uploadDocument(token, body);
          break;
        case 'deleteDocument':
          result = options.mirror.deleteDocument(token, body);
          break;
        case 'saveProfile':
          result = options.mirror.saveProfile(token, body);
          break;
        default:
          result = { ok: false, error: 'Unsupported action.' };
      }

      if (result.ok === false) {
        const msg = String(result.error || '');
        const code = msg.includes('Sign in') || msg.includes('Session') || msg.includes('Invalid email') ? 401 : 400;
        return json(result, code);
      }
      return json(result, 200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Account request failed.';
      const code = msg.includes('Sign in') || msg.includes('Session') || msg.includes('expired') ? 401 : 400;
      return json({ ok: false, error: msg }, code);
    }
  };
}
