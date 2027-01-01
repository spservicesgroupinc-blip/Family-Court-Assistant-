import { emptyCase, mergeCloudCases, openCases, writeCase } from './services/workspace';
import { CaseContext } from './components/CaseContext';
import type {
  AccountUser,
  CaseFile,
  ChatMessage,
  CloudDocumentRecord,
  Situation,
  StorageBackendMode,
  UserProfile,
  ViewMode,
  Workspace,
} from './types';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar';
import DisclaimerModal from './components/DisclaimerModal';
import LandingPage from './components/LandingPage';
import DashboardView from './components/DashboardView';
import FileManager from './components/FileManager';
import ResearchTool from './components/ResearchTool';
import MotionDrafter from './components/MotionDrafter';
import Resolution from './components/Resolution';
import ProfileSettings from './components/ProfileSettings';
import AccountView from './components/AccountView';
import Toast, { ToastNotice } from './components/Toast';
import { SITUATIONS } from './constants';
import { getProfileCompleteness } from './utils/legalFormatting';
import {
  clearMemorySession,
  deleteDocumentFromCloud,
  fetchBackendStatus,
  fileToBase64,
  hasActiveSession,
  saveCaseToCloud,
  syncAccountData,
  uploadDocumentToCloud,
  type AuthSessionResult,
} from './services/authService';

const MAX_DRIVE_RAW_BYTES = 10 * 1024 * 1024;

const App: React.FC = () => {
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return localStorage.getItem('hasVisited') !== 'true';
  });

  const [disclaimerOpen, setDisclaimerOpen] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return localStorage.getItem('disclaimerAccepted') !== 'true';
  });

  const [currentView, setCurrentView] = useState<ViewMode>('dashboard');
  const [selectedFileIdForReader, setSelectedFileIdForReader] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<Awaited<ReturnType<typeof openCases>>>();
  const [storageError, setStorageError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  // Account & Google Sheets / Drive sync state (session token lives only in memory via authService)
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [backendMode, setBackendMode] = useState<StorageBackendMode>('preview');
  const [cloudDocuments, setCloudDocuments] = useState<CloudDocumentRecord[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const { files: caseFiles = [], profile: userProfile } = workspace?.current ?? {};

  useEffect(() => {
    openCases()
      .then(setWorkspace)
      .catch(() =>
        setStorageError(
          'Could not open local case storage. Check browser storage and reload. Your previous data has been retained.',
        ),
      );
    fetchBackendStatus()
      .then((s) => setBackendMode(s.mode))
      .catch(() => {});
  }, []);

  const [toast, setToast] = useState<ToastNotice | null>(null);

  const notify = useCallback((tone: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString();
    setToast({ id, tone, message });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4000);
  }, []);

  const syncCaseInBackground = useCallback(
    async (savedCase: Workspace) => {
      if (!hasActiveSession()) return;
      setSyncing(true);
      try {
        await saveCaseToCloud(savedCase);
        setLastSyncedAt(Date.now());
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Cloud sync failed. Local changes were saved.');
      } finally {
        setSyncing(false);
      }
    },
    [notify],
  );

  const update = async (patch: Partial<Workspace>) => {
    if (!workspace || busy.current) {
      notify('error', 'A save is in progress. Please retry.');
      return false;
    }
    busy.current = true;
    setSaving(true);
    try {
      const current = await writeCase({ ...workspace.current, ...patch });
      setWorkspace({ ...workspace, current });
      setStorageError('');
      void syncCaseInBackground(current);
      return true;
    } catch (error) {
      setStorageError(
        error instanceof Error && error.message.includes('another tab')
          ? error.message
          : 'Save failed. Check browser storage space. Keep this page open and try again.',
      );
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const switchCase = async (id: string) => {
    if (!workspace || busy.current) return;
    const name = id ? '' : window.prompt('New case name')?.trim();
    if (!id && !name) return;
    if (name && workspace.cases.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      notify('error', 'Choose a different case name.');
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      const created = name ? await writeCase(emptyCase(name)) : null;
      const next = created ? created.id : id;
      sessionStorage.setItem('activeCase', next);
      const loaded = await openCases();
      setWorkspace(loaded);
      setSelectedFileIdForReader(null);
      setCurrentView('dashboard');
      setStorageError('');
      if (created) {
        void syncCaseInBackground(created);
      }
    } catch {
      notify('error', 'Could not open that case. Check local storage.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const handleUpload = async (file: CaseFile, rawFile?: File) => {
    if (!workspace) return false;
    let enriched: CaseFile = file;

    if (hasActiveSession() && accountUser) {
      setSyncing(true);
      try {
        let base64Data: string | undefined;
        if (rawFile && rawFile.size <= MAX_DRIVE_RAW_BYTES) {
          base64Data = await fileToBase64(rawFile);
        }
        const stored = await uploadDocumentToCloud({
          caseId: workspace.current.id,
          document: file,
          base64Data,
        });
        enriched = {
          ...file,
          driveFileId: stored.driveFileId,
          driveUrl: stored.driveUrl || file.driveUrl,
          sizeBytes: stored.sizeBytes,
        };
        setCloudDocuments((prev) => [stored, ...prev.filter((d) => d.docId !== stored.docId)]);
        setLastSyncedAt(Date.now());
      } catch (err) {
        notify(
          'error',
          err instanceof Error
            ? `Saved locally, but Drive upload failed: ${err.message}`
            : 'Saved locally, but Drive upload failed.',
        );
      } finally {
        setSyncing(false);
      }
    }

    return update({ files: [enriched, ...caseFiles] });
  };

  const handleDelete = async (id: string) => {
    const ok = await update({
      files: caseFiles.filter((f) => f.id !== id),
      notes: workspace!.current.notes.filter((n) => n.source !== id),
    });
    if (ok && hasActiveSession() && accountUser) {
      setSyncing(true);
      try {
        await deleteDocumentFromCloud(id);
        setCloudDocuments((prev) => prev.filter((d) => d.docId !== id));
        setLastSyncedAt(Date.now());
      } catch {
        notify('info', 'Removed locally. Sync again to update Drive.');
      } finally {
        setSyncing(false);
      }
    }
    return ok;
  };

  const handleSaveProfile = (profile: UserProfile) => update({ profile });

  const handleAuthenticated = async (result: AuthSessionResult) => {
    setAccountUser(result.user);
    setBackendMode(result.mode);
    setCloudDocuments(result.documents);
    setLastSyncedAt(Date.now());

    if (result.cases.length > 0) {
      const syncedId = await mergeCloudCases(result.cases);
      if (syncedId) sessionStorage.setItem('activeCase', syncedId);
      setWorkspace(await openCases());
      notify(
        'success',
        `Signed in as @${result.user.username}. Synced ${result.cases.length} ${
          result.cases.length === 1 ? 'case' : 'cases'
        } and ${result.documents.length} ${result.documents.length === 1 ? 'document' : 'documents'}.`,
      );
    } else if (workspace) {
      try {
        await saveCaseToCloud(workspace.current);
        setLastSyncedAt(Date.now());
      } catch {
        // Initial case sync can be retried via Sync now
      }
      notify('success', `Signed in as @${result.user.username}. Your workspace is now linked.`);
    }
  };

  const handleSyncNow = async () => {
    if (!workspace || !hasActiveSession()) return;
    setSyncing(true);
    try {
      await saveCaseToCloud(workspace.current);
      const data = await syncAccountData();
      setBackendMode(data.mode);
      setCloudDocuments(data.documents);
      if (data.cases.length > 0) {
        await mergeCloudCases(data.cases);
        setWorkspace(await openCases());
      }
      setLastSyncedAt(Date.now());
      notify('success', 'Cases and documents are synced with your account.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Sync failed. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSignedOut = () => {
    clearMemorySession();
    setAccountUser(null);
    setCloudDocuments([]);
    setLastSyncedAt(null);
  };

  const handleEnterWorkspace = (initialView?: ViewMode) => {
    if (initialView) setCurrentView(initialView);
    setShowLanding(false);
    localStorage.setItem('hasVisited', 'true');
  };

  // Turns the landing conversation into a case and links the signed-in account.
  const handleJoin = async (messages: ChatMessage[], situation?: Situation, authResult?: AuthSessionResult) => {
    if (!workspace || busy.current) throw new Error('Still saving. Please try again.');
    if (authResult) {
      setAccountUser(authResult.user);
      setBackendMode(authResult.mode);
      setCloudDocuments(authResult.documents);
      setLastSyncedAt(Date.now());
    }
    if (messages.length || situation) {
      busy.current = true;
      try {
        const { cases, current } = workspace;
        const untouched =
          cases.length === 1 &&
          !current.revision &&
          !current.files.length &&
          !Object.entries(current.profile).some(([key, value]) => key !== 'role' && value);
        const wanted = SITUATIONS.find((s) => s.id === situation)?.caseName ?? 'My family plan';
        const taken = new Set(cases.map((c) => c.name.toLowerCase()));
        let name = wanted;
        for (let n = 2; taken.has(name.toLowerCase()); n++) name = wanted + ' ' + n;
        const saved = await writeCase({
          ...(untouched ? current : emptyCase(name)),
          name,
          situation,
          messages,
        });
        sessionStorage.setItem('activeCase', saved.id);
        setWorkspace(await openCases());
        if (hasActiveSession()) {
          await saveCaseToCloud(saved).catch(() => {});
          setLastSyncedAt(Date.now());
        }
      } catch {
        throw new Error('Your account is ready, but the conversation could not be saved. Try again.');
      } finally {
        busy.current = false;
      }
    } else if (authResult && authResult.cases.length > 0) {
      const syncedId = await mergeCloudCases(authResult.cases);
      if (syncedId) sessionStorage.setItem('activeCase', syncedId);
      setWorkspace(await openCases());
    }
    handleEnterWorkspace(messages.length ? 'assistant' : 'dashboard');
    if (messages.length) {
      notify('success', 'Your conversation is saved and linked to your account.');
    } else if (authResult) {
      notify('success', `Welcome back, @${authResult.user.username}.`);
    }
  };

  const handleAcceptDisclaimer = () => {
    setDisclaimerOpen(false);
    localStorage.setItem('disclaimerAccepted', 'true');
  };

  const handleInspectFileFromDashboard = (fileId: string) => {
    setSelectedFileIdForReader(fileId);
    setCurrentView('files');
  };

  if (!workspace || !userProfile)
    return (
      <p className="p-8" role="status">
        {storageError || 'Opening cases…'}
      </p>
    );
  const profileCompleteness = getProfileCompleteness(userProfile);

  if (showLanding) {
    return <LandingPage onEnter={handleEnterWorkspace} onJoin={handleJoin} />;
  }

  return (
    <div className="flex flex-col md:flex-row bg-slate-50 h-full overflow-hidden w-full">
      <DisclaimerModal isOpen={disclaimerOpen} onAccept={handleAcceptDisclaimer} />
      <Toast notice={toast} onDismiss={() => setToast(null)} />

      <Sidebar
        currentView={currentView}
        onViewChange={setCurrentView}
        filesCount={caseFiles.length}
        profileComplete={profileCompleteness.isComplete}
        accountUser={accountUser}
        onOpenDisclaimer={() => setDisclaimerOpen(true)}
        onReturnHome={() => setShowLanding(true)}
      />

      <CaseContext.Provider value={{ current: workspace.current, update }}>
        <main
          key={workspace.current.id}
          className="flex flex-col flex-1 min-h-0 min-w-0 h-full pb-[60px] md:pb-0 overflow-hidden relative w-full"
        >
          <div className="case-bar no-print bg-white border-b border-slate-200 px-3 md:px-5 py-1 text-sm flex gap-2 items-center">
            <label className="font-medium shrink-0" htmlFor="active-case">
              Case
            </label>
            <select
              id="active-case"
              className="min-w-0 flex-1 max-w-[46%] sm:max-w-[50%] rounded-md bg-legal-50 px-2 min-h-10"
              value={workspace.current.id}
              disabled={saving}
              onChange={(e) => switchCase(e.target.value)}
            >
              {workspace.cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving}
              onClick={() => switchCase('')}
              className="text-legal-800 font-semibold min-h-11 px-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              New case
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('account')}
              className="ml-auto min-h-11 px-2.5 text-xs sm:text-sm font-semibold text-legal-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {accountUser ? `@${accountUser.username}` : 'Sign in'}
            </button>
          </div>
          {storageError && (
            <p role="alert" className="p-2 bg-red-50 text-red-800">
              {storageError}
            </p>
          )}
          <div className="flex-1 min-h-0">
            {currentView === 'dashboard' && (
              <DashboardView
                onViewChange={setCurrentView}
                files={caseFiles}
                profile={userProfile}
                onInspectFile={handleInspectFileFromDashboard}
              />
            )}
            {currentView === 'assistant' && (
              <Resolution go={setCurrentView} files={caseFiles} onUpload={handleUpload} onNotify={notify} />
            )}
            {currentView === 'research' && <ResearchTool onSave={handleUpload} onNotify={notify} />}
            {currentView === 'drafting' && (
              <MotionDrafter
                files={caseFiles}
                profile={userProfile}
                onSave={handleUpload}
                onNavigate={setCurrentView}
                onNotify={notify}
              />
            )}
            {currentView === 'files' && (
              <FileManager
                files={caseFiles}
                onUpload={handleUpload}
                onDelete={handleDelete}
                onNotify={notify}
                initialSelectedFileId={selectedFileIdForReader}
                onClearInitialSelection={() => setSelectedFileIdForReader(null)}
              />
            )}
            {currentView === 'profile' && (
              <ProfileSettings profile={userProfile} onSave={handleSaveProfile} onNotify={notify} />
            )}
            {currentView === 'account' && (
              <AccountView
                user={accountUser}
                backendMode={backendMode}
                cloudDocuments={cloudDocuments}
                cases={workspace.cases}
                currentCase={workspace.current}
                syncing={syncing}
                lastSyncedAt={lastSyncedAt}
                onAuthenticated={handleAuthenticated}
                onSignedOut={handleSignedOut}
                onSyncNow={handleSyncNow}
                onNavigate={setCurrentView}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </CaseContext.Provider>
    </div>
  );
};

export default App;
