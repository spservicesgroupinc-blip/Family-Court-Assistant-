import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  FolderOpen,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import appsScriptCode from '../apps-script/Code.gs?raw';
import type { AccountUser, CloudDocumentRecord, StorageBackendMode, ViewMode, Workspace } from '../types';
import {
  fetchBackendStatus,
  loginAccount,
  logoutAccount,
  registerAccount,
  validateAuthInputs,
  type AuthSessionResult,
  type BackendStatus,
} from '../services/authService';
import { formatShortDate } from '../utils/legalFormatting';

interface AccountViewProps {
  user: AccountUser | null;
  backendMode: StorageBackendMode;
  cloudDocuments: CloudDocumentRecord[];
  cases: { id: string; name: string }[];
  currentCase: Workspace;
  syncing: boolean;
  lastSyncedAt: number | null;
  onAuthenticated: (result: AuthSessionResult) => Promise<void>;
  onSignedOut: () => void;
  onSyncNow: () => Promise<void>;
  onNavigate: (view: ViewMode) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(0, bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const inputBase =
  'mt-1.5 w-full min-h-11 px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-700 rounded-md text-base text-slate-900 placeholder:text-slate-400 outline-none transition-colors';

const AccountView: React.FC<AccountViewProps> = ({
  user,
  backendMode,
  cloudDocuments,
  cases,
  currentCase,
  syncing,
  lastSyncedAt,
  onAuthenticated,
  onSignedOut,
  onSyncNow,
  onNavigate,
  onNotify,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const [status, setStatus] = useState<BackendStatus | null>(null);
  const [codeExpanded, setCodeExpanded] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let active = true;
    fetchBackendStatus()
      .then((res) => {
        if (active) setStatus(res);
      })
      .catch(() => {
        if (active) setStatus({ configured: false, mode: 'preview' });
      });
    return () => {
      active = false;
    };
  }, []);

  const activeMode = status?.mode ?? backendMode;
  const isLiveGoogle = activeMode === 'google-apps-script';

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const validation = validateAuthInputs({ mode: authTab, email, username, password });
    setFieldErrors(validation);
    setSubmitError('');
    if (Object.keys(validation).length > 0) return;

    setBusy(true);
    try {
      const result =
        authTab === 'register'
          ? await registerAccount({
              email: email.trim(),
              username: username.trim(),
              displayName: displayName.trim() || username.trim(),
              password,
              initialCase: currentCase,
            })
          : await loginAccount({ email: email.trim(), password });

      setPassword('');
      setFieldErrors({});
      await onAuthenticated(result);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await logoutAccount();
      onSignedOut();
      onNotify('info', 'Signed out. Local browser copies remain accessible on this device.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptCode);
      setCopiedCode(true);
      onNotify('success', 'Copied apps-script/Code.gs to clipboard.');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      onNotify('error', 'Clipboard unavailable. Use Download Code.gs instead.');
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([appsScriptCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Code.gs';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('success', 'Downloaded Code.gs.');
  };

  return (
    <div className="h-full overflow-y-auto legal-scroll">
      <div className="max-w-6xl mx-auto px-5 md:px-10 py-7 md:py-10 pb-12 space-y-8">
        {/* Page Header */}
        <header className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-legal-600 mb-2">
              {isLiveGoogle
                ? 'Google Sheets Accounts · Google Drive Storage'
                : 'Local Preview Mirror · Ready for Google Apps Script'}
            </p>
            <h1 className="font-serif text-3xl font-bold text-legal-900 tracking-tight">
              Account &amp; Drive Storage
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Link your login through Google Sheets and store every case profile, note, draft, and uploaded
              document inside your dedicated Google Drive folder.
            </p>
          </div>
          {user && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={syncing || busy}
                onClick={onSyncNow}
                className="min-h-11 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-legal-900 bg-white border border-slate-300 hover:border-legal-600 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} strokeWidth={1.75} aria-hidden="true" />
                <span>{syncing ? 'Syncing…' : 'Sync now'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="min-h-11 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:border-red-400 hover:text-red-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </header>

        {/* Primary Section: Auth Form (signed out) OR Connected Account & Storage Ledger (signed in) */}
        {!user ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section
              aria-labelledby="account-auth-heading"
              className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 md:p-8"
            >
              <div
                role="tablist"
                aria-label="Account sign-in mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'login'}
                  onClick={() => {
                    setAuthTab('login');
                    setFieldErrors({});
                    setSubmitError('');
                  }}
                  className={`min-h-11 px-4 text-sm font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'login'
                      ? 'bg-white text-legal-900 shadow-xs'
                      : 'text-slate-600 hover:text-legal-900'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'register'}
                  onClick={() => {
                    setAuthTab('register');
                    setFieldErrors({});
                    setSubmitError('');
                  }}
                  className={`min-h-11 px-4 text-sm font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'register'
                      ? 'bg-white text-legal-900 shadow-xs'
                      : 'text-slate-600 hover:text-legal-900'
                  }`}
                >
                  Create account
                </button>
              </div>

              <h2 id="account-auth-heading" className="font-serif text-2xl font-bold text-legal-900">
                {authTab === 'login' ? 'Sign in to your account' : 'Create your linked account'}
              </h2>
              <p className="text-sm text-slate-600 mt-1 mb-6">
                {authTab === 'login'
                  ? 'Loads your synced cases, court profile, and Google Drive documents into this workspace.'
                  : 'Creates your row in the Google Sheets account index and initializes your personal Google Drive storage folder.'}
              </p>

              <form onSubmit={handleAuthSubmit} noValidate className="space-y-5">
                <div>
                  <label htmlFor="auth-email" className="block text-sm font-semibold text-slate-800">
                    {authTab === 'register' ? 'Email address' : 'Email or username'}
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type={authTab === 'register' ? 'email' : 'text'}
                    inputMode={authTab === 'register' ? 'email' : 'text'}
                    autoComplete={authTab === 'register' ? 'email' : 'username'}
                    placeholder={authTab === 'register' ? 'alex@example.com' : 'alex@example.com or alex_in'}
                    value={email}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    className={inputBase}
                  />
                  {fieldErrors.email && (
                    <p id="auth-email-error" role="alert" className="mt-1.5 text-sm text-red-700">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {authTab === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="auth-username" className="block text-sm font-semibold text-slate-800">
                        Username
                      </label>
                      <input
                        id="auth-username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        placeholder="alex_morgan"
                        value={username}
                        disabled={busy}
                        aria-invalid={Boolean(fieldErrors.username)}
                        aria-describedby={fieldErrors.username ? 'auth-username-error' : undefined}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: '' }));
                        }}
                        className={inputBase}
                      />
                      {fieldErrors.username && (
                        <p id="auth-username-error" role="alert" className="mt-1.5 text-sm text-red-700">
                          {fieldErrors.username}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="auth-display-name" className="block text-sm font-semibold text-slate-800">
                        Display name <span className="font-normal text-slate-500">(optional)</span>
                      </label>
                      <input
                        id="auth-display-name"
                        name="displayName"
                        type="text"
                        autoComplete="name"
                        placeholder="Alex Morgan"
                        value={displayName}
                        disabled={busy}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className={inputBase}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-password" className="block text-sm font-semibold text-slate-800">
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authTab === 'register' ? 'new-password' : 'current-password'}
                      placeholder={authTab === 'register' ? 'At least 8 characters' : 'Enter your password'}
                      value={password}
                      disabled={busy}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? 'auth-password-error' : 'auth-password-help'}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      className="w-full min-h-11 pl-3.5 pr-12 py-2.5 bg-white border border-slate-300 focus:border-legal-700 rounded-md text-base text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-10 min-w-10 inline-flex items-center justify-center text-slate-500 hover:text-legal-900 rounded cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <p id="auth-password-error" role="alert" className="mt-1.5 text-sm text-red-700">
                      {fieldErrors.password}
                    </p>
                  ) : (
                    <p id="auth-password-help" className="mt-1.5 text-xs text-slate-500">
                      {authTab === 'register'
                        ? 'Hashed with a unique salt before being written to the Users sheet.'
                        : 'Session tokens stay in memory and are never stored in browser localStorage.'}
                    </p>
                  )}
                </div>

                {submitError && (
                  <p role="alert" className="p-3 rounded-md bg-red-50 text-sm text-red-800">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-12 px-5 py-3 bg-legal-900 hover:bg-legal-800 active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-all cursor-pointer"
                >
                  {busy
                    ? authTab === 'register'
                      ? 'Creating account…'
                      : 'Signing in…'
                    : authTab === 'register'
                      ? 'Create account & link storage'
                      : 'Sign in to workspace'}
                </button>
              </form>
            </section>

            {/* Right Column: What Gets Stored in Sheets & Drive */}
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-5">
              <div>
                <p className="text-xs font-medium text-legal-600 mb-1.5">Storage Architecture</p>
                <h3 className="font-serif text-xl font-bold text-legal-900">
                  How your Sheets &amp; Drive data is organized
                </h3>
              </div>

              <dl className="divide-y divide-slate-200 text-sm">
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-medium text-slate-800">Users sheet</dt>
                  <dd className="text-slate-600 text-right">Salted hashes &amp; Drive folder link</dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-medium text-slate-800">Sessions sheet</dt>
                  <dd className="text-slate-600 text-right">Hashed 7-day tokens</dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-medium text-slate-800">Drive /Cases</dt>
                  <dd className="text-slate-600 text-right">Full case JSON &amp; notes</dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-medium text-slate-800">Drive /Documents</dt>
                  <dd className="text-slate-600 text-right">Uploaded files &amp; OCR text</dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-medium text-slate-800">Current backend</dt>
                  <dd className="font-mono text-xs text-legal-800 text-right">
                    {isLiveGoogle ? 'Google Apps Script (Live)' : 'Local Preview Mirror'}
                  </dd>
                </div>
              </dl>

              {!isLiveGoogle && (
                <p className="text-xs text-slate-600 leading-relaxed pt-1">
                  You can register, sign in, and sync right now using the local preview mirror. Deploy{' '}
                  <span className="font-mono text-legal-800">Code.gs</span> below and set{' '}
                  <span className="font-mono text-legal-800">APPS_SCRIPT_URL</span> on the server to switch
                  seamlessly to your live Google Sheet and Google Drive.
                </p>
              )}
            </aside>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Signed-In Account Summary */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-5">
              <div>
                <p className="text-xs font-medium text-legal-600 mb-1">Signed-In Account</p>
                <h2 className="font-serif text-2xl font-bold text-legal-900">{user.displayName}</h2>
                <p className="text-sm text-slate-600 mt-0.5 break-all">
                  {user.email} <span aria-hidden="true">·</span> @{user.username}
                </p>
              </div>

              <dl className="divide-y divide-slate-200 text-sm">
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Storage backend</dt>
                  <dd className="font-medium text-legal-900 text-right">
                    {isLiveGoogle ? 'Google Sheets & Drive' : 'Local Preview Mirror'}
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Synced cases</dt>
                  <dd className="font-mono tabular-nums text-legal-900 font-semibold">{cases.length}</dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Drive documents</dt>
                  <dd className="font-mono tabular-nums text-legal-900 font-semibold">
                    {cloudDocuments.length}
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">User folder ID</dt>
                  <dd className="font-mono text-xs text-slate-700 truncate max-w-[190px]" title={user.driveFolderId}>
                    {user.driveFolderId || 'Pending sync'}
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="text-slate-600">Last synced</dt>
                  <dd className="font-mono text-xs tabular-nums text-slate-700">
                    {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : 'Just now'}
                  </dd>
                </div>
              </dl>

              {user.driveFolderUrl && (
                <a
                  href={user.driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-11 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-legal-900 hover:bg-legal-800 rounded-md transition-colors"
                >
                  <span>Open Google Drive folder</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
            </section>

            {/* Synced Cases & Documents Receipt Ledger */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-serif text-xl font-bold text-legal-900">Stored Documents &amp; Cases</h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Every edit to your profile, notes, chats, or uploaded files syncs automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('files')}
                  className="min-h-11 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-legal-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Manage files</span>
                </button>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">Cases linked to account</h4>
                <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  {cases.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                      <span className="font-medium text-legal-900 truncate">{c.name}</span>
                      <span className="font-mono text-xs text-slate-500 whitespace-nowrap">
                        {c.id === currentCase.id ? 'Active case' : 'Synced'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">Documents stored in user folder</h4>
                {cloudDocuments.length === 0 ? (
                  <div className="py-8 text-center border-t border-b border-slate-200">
                    <p className="text-sm font-medium text-legal-900">No documents uploaded yet</p>
                    <p className="text-xs text-slate-600 mt-1 mb-4">
                      Upload a court order, schedule, or note in Case Files to archive it in your Drive folder.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('files')}
                      className="min-h-11 px-4 py-2 text-xs font-semibold text-white bg-legal-900 hover:bg-legal-800 rounded-md transition-colors cursor-pointer"
                    >
                      Upload first document
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                    {cloudDocuments.map((doc) => (
                      <div
                        key={doc.docId}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-legal-900 truncate">{doc.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            <span>{doc.docType}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">{doc.wordCount.toLocaleString()} words</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{formatShortDate(doc.dateAdded)}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                          <span className="font-mono text-xs tabular-nums text-slate-500">
                            {formatBytes(doc.sizeBytes)}
                          </span>
                          {doc.driveUrl && (
                            <a
                              href={doc.driveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-legal-800 hover:underline whitespace-nowrap"
                            >
                              <span>Drive</span>
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Google Apps Script (Code.gs) Setup & Source Code Section */}
        <section
          aria-labelledby="gas-setup-heading"
          className="bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-legal-600 mb-1">
                {isLiveGoogle ? 'Google Apps Script Backend · Connected' : 'Google Apps Script Backend'}
              </p>
              <h2 id="gas-setup-heading" className="font-serif text-2xl font-bold text-legal-900">
                {isLiveGoogle ? (
                  <>
                    Connected <span className="font-mono text-xl">Code.gs</span> Backend
                  </>
                ) : (
                  <>
                    Deploy <span className="font-mono text-xl">Code.gs</span> to Google Sheets &amp; Drive
                  </>
                )}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {isLiveGoogle
                  ? 'Accounts, sessions, cases, and uploaded files are routing live through your deployed Google Apps Script Web App.'
                  : 'Paste this script into Google Apps Script to connect live Google Sheets authentication and isolated Google Drive user storage.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-11 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-legal-900 hover:bg-legal-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copiedCode ? 'Copied Code.gs' : 'Copy Code.gs'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCode}
                className="min-h-11 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-legal-900 bg-white border border-slate-300 hover:border-legal-600 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Download Code.gs</span>
              </button>
            </div>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2 border-t border-slate-200 text-sm">
            <li className="pt-3">
              <p className="font-mono text-xs text-legal-600 mb-1">01. Create Script</p>
              <p className="text-slate-700 leading-relaxed">
                Open <span className="font-medium text-legal-900">script.google.com</span>, create a new
                project, and paste <span className="font-mono text-xs">Code.gs</span>.
              </p>
            </li>
            <li className="pt-3">
              <p className="font-mono text-xs text-legal-600 mb-1">02. Initialize</p>
              <p className="text-slate-700 leading-relaxed">
                Run <span className="font-mono text-xs">setupDatabase()</span> once to auto-create the five
                Sheets tabs and Drive root folder.
              </p>
            </li>
            <li className="pt-3">
              <p className="font-mono text-xs text-legal-600 mb-1">03. Deploy Web App</p>
              <p className="text-slate-700 leading-relaxed">
                Deploy as a Web App (<span className="font-medium">Execute as: Me</span>,{' '}
                <span className="font-medium">Who has access: Anyone</span>).
              </p>
            </li>
            <li className="pt-3">
              <p className="font-mono text-xs text-legal-600 mb-1">04. Set Env Vars</p>
              <p className="text-slate-700 leading-relaxed">
                Add <span className="font-mono text-xs">APPS_SCRIPT_URL</span> (and optional{' '}
                <span className="font-mono text-xs">APPS_SCRIPT_SECRET</span>) in server settings.
              </p>
            </li>
          </ol>

          <div className="border-t border-slate-200 pt-4">
            <button
              type="button"
              aria-expanded={codeExpanded}
              onClick={() => setCodeExpanded((prev) => !prev)}
              className="min-h-11 inline-flex items-center gap-2 text-sm font-semibold text-legal-800 hover:text-legal-900 cursor-pointer"
            >
              <FileCode2 className="w-4 h-4" aria-hidden="true" />
              <span>{codeExpanded ? 'Hide Code.gs source' : 'Inspect full Code.gs source'}</span>
            </button>

            {codeExpanded && (
              <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 overflow-hidden">
                <div className="px-4 py-2 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600 font-mono">
                  <span>apps-script/Code.gs</span>
                  <span className="tabular-nums">{appsScriptCode.split('\n').length} lines</span>
                </div>
                <pre className="p-4 text-xs font-mono text-slate-800 overflow-x-auto max-h-[420px] overflow-y-auto legal-scroll leading-relaxed">
                  <code>{appsScriptCode}</code>
                </pre>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default AccountView;
