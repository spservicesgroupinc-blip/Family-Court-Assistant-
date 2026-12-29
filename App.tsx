import { emptyCase, openCases, writeCase } from './services/workspace';
import { CaseContext } from './components/CaseContext';
import type { Workspace } from './types';
import React, { useState, useEffect, useCallback } from 'react';
import { Download } from 'lucide-react';
import Sidebar from './components/Sidebar';
import DisclaimerModal from './components/DisclaimerModal';
import LandingPage from './components/LandingPage';
import DashboardView from './components/DashboardView';
import FileManager from './components/FileManager';
import ResearchTool from './components/ResearchTool';
import MotionDrafter from './components/MotionDrafter';
import Resolution from './components/Resolution';
import ProfileSettings from './components/ProfileSettings';
import Toast, { ToastNotice } from './components/Toast';
import { ViewMode, CaseFile, UserProfile, ChatMessage, Situation } from './types';
import { SITUATIONS } from './constants';
import { getProfileCompleteness } from './utils/legalFormatting';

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
  const busy = React.useRef(false);
  const { files: caseFiles = [], profile: userProfile } = workspace?.current ?? {};
  useEffect(() => {
    openCases()
      .then(setWorkspace)
      .catch(() =>
        setStorageError(
          'Could not open local case storage. Check browser storage and reload. Your previous data has been retained.',
        ),
      );
  }, []);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const notify = useCallback((tone: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString();
    setToast({ id, tone, message });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4000);
  }, []);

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
      const next = name ? (await writeCase(emptyCase(name))).id : id;
      sessionStorage.setItem('activeCase', next);
      setWorkspace(await openCases());
      setSelectedFileIdForReader(null);
      setCurrentView('dashboard');
      setStorageError('');
    } catch {
      notify('error', 'Could not open that case. Check local storage.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const handleUpload = (file: CaseFile) => update({ files: [file, ...caseFiles] });
  const handleDelete = (id: string) =>
    update({
      files: caseFiles.filter((f) => f.id !== id),
      notes: workspace!.current.notes.filter((n) => n.source !== id),
    });
  const handleSaveProfile = (profile: UserProfile) => update({ profile });

  const handleEnterWorkspace = (initialView?: ViewMode) => {
    if (initialView) setCurrentView(initialView);
    setShowLanding(false);
    localStorage.setItem('hasVisited', 'true');
  };

  // Turns the landing conversation into a case, so the parent never repeats their story.
  const handleJoin = async (messages: ChatMessage[], situation?: Situation) => {
    if (!workspace || busy.current) throw new Error('Still saving. Please try again.');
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
      } catch {
        throw new Error('Your account is ready, but the conversation could not be saved. Try again.');
      } finally {
        busy.current = false;
      }
    }
    handleEnterWorkspace('assistant');
    if (messages.length) notify('success', 'Your conversation is saved. Pick up where you left off.');
  };

  const handleAcceptDisclaimer = () => {
    setDisclaimerOpen(false);
    localStorage.setItem('disclaimerAccepted', 'true');
  };

  const handleInspectFileFromDashboard = (fileId: string) => {
    setSelectedFileIdForReader(fileId);
    setCurrentView('files');
  };

  const handleInstallClick = () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => setDeferredPrompt(null));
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
    <div className="flex flex-col md:flex-row bg-slate-50 h-screen overflow-hidden w-full">
      <DisclaimerModal isOpen={disclaimerOpen} onAccept={handleAcceptDisclaimer} />
      <Toast notice={toast} onDismiss={() => setToast(null)} />

      <Sidebar
        currentView={currentView}
        onViewChange={setCurrentView}
        filesCount={caseFiles.length}
        profileComplete={profileCompleteness.isComplete}
        onOpenDisclaimer={() => setDisclaimerOpen(true)}
        onReturnHome={() => setShowLanding(true)}
      />

      {deferredPrompt && (
        <div className="hidden md:block fixed top-4 right-6 z-40 no-print">
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-2 bg-legal-900 hover:bg-legal-800 text-white text-xs font-medium px-3.5 py-2 rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Install App</span>
          </button>
        </div>
      )}

      <CaseContext.Provider value={{ current: workspace.current, update }}>
        <main
          key={workspace.current.id}
          className="flex flex-col flex-1 min-w-0 h-full overflow-hidden relative w-full"
        >
          <div className="no-print bg-white border-b border-slate-200 px-5 py-2 text-sm flex gap-3 items-center">
            <label className="font-medium" htmlFor="active-case">
              Case
            </label>
            <select
              id="active-case"
              className="max-w-[45%] p-1"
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
            <button disabled={saving} onClick={() => switchCase('')} className="text-legal-700 underline">
              New case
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
          </div>
        </main>
      </CaseContext.Provider>
    </div>
  );
};

export default App;
