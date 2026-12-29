import React, { useState, useEffect, useCallback } from 'react';
import { Download } from 'lucide-react';
import Sidebar from './components/Sidebar';
import DisclaimerModal from './components/DisclaimerModal';
import LandingPage from './components/LandingPage';
import DashboardView from './components/DashboardView';
import FileManager from './components/FileManager';
import ResearchTool from './components/ResearchTool';
import MotionDrafter from './components/MotionDrafter';
import ChatInterface from './components/ChatInterface';
import ProfileSettings from './components/ProfileSettings';
import Toast, { ToastNotice } from './components/Toast';
import { ViewMode, CaseFile, UserProfile } from './types';
import { SEED_CASE_FILES, getProfileCompleteness } from './utils/legalFormatting';

const EMPTY_PROFILE: UserProfile = {
  fullName: '',
  opponentName: '',
  causeNumber: '',
  children: '',
  county: '',
  role: 'Petitioner',
};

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

  const [caseFiles, setCaseFiles] = useState<CaseFile[]>(() => {
    try {
      const saved = localStorage.getItem('caseFiles');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fall back to starter records if stored JSON is malformed
    }
    return SEED_CASE_FILES;
  });

  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('userProfile');
      if (saved) return { ...EMPTY_PROFILE, ...JSON.parse(saved) };
    } catch {
      // Use empty profile fallback
    }
    return EMPTY_PROFILE;
  });

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  useEffect(() => {
    localStorage.setItem('caseFiles', JSON.stringify(caseFiles));
  }, [caseFiles]);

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

  const handleUpload = useCallback((file: CaseFile) => {
    setCaseFiles((prev) => [file, ...prev]);
  }, []);

  const handleDelete = useCallback((id: string) => {
    setCaseFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const handleSaveProfile = useCallback((profile: UserProfile) => {
    setUserProfile(profile);
    localStorage.setItem('userProfile', JSON.stringify(profile));
  }, []);

  const handleEnterWorkspace = (initialView?: ViewMode) => {
    if (initialView) setCurrentView(initialView);
    setShowLanding(false);
    localStorage.setItem('hasVisited', 'true');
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

  const profileCompleteness = getProfileCompleteness(userProfile);

  if (showLanding) {
    return <LandingPage onEnter={handleEnterWorkspace} />;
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

      <main className="flex-1 h-full overflow-hidden relative w-full">
        {currentView === 'dashboard' && (
          <DashboardView
            onViewChange={setCurrentView}
            files={caseFiles}
            profile={userProfile}
            onInspectFile={handleInspectFileFromDashboard}
          />
        )}
        {currentView === 'assistant' && (
          <ChatInterface files={caseFiles} onUpload={handleUpload} onNotify={notify} />
        )}
        {currentView === 'research' && (
          <ResearchTool onSave={handleUpload} onNotify={notify} />
        )}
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
          <ProfileSettings
            profile={userProfile}
            onSave={handleSaveProfile}
            onNotify={notify}
          />
        )}
      </main>
    </div>
  );
};

export default App;