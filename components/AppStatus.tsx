import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

export default function AppStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const connectivity = () => setOnline(navigator.onLine);
    const offer = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallPrompt);
    };
    const clear = () => setInstall(null);
    window.addEventListener('online', connectivity);
    window.addEventListener('offline', connectivity);
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', clear);
    return () => {
      window.removeEventListener('online', connectivity);
      window.removeEventListener('offline', connectivity);
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', clear);
    };
  }, []);

  if (online && !install) return null;
  return (
    <div role="status" className="no-print flex items-center justify-center gap-2 bg-legal-900 text-white text-sm px-3 min-h-11">
      {!online ? (
        <><WifiOff size={18} className="shrink-0" />Offline. AI, shared cases and document scanning need a connection.</>
      ) : install && (
        <>
          <button className="flex items-center gap-2 min-h-11 font-semibold" onClick={() => {
            setInstall(null);
            install.prompt().catch(() => console.warn('Install prompt unavailable.'));
          }}>
            <Download size={16} /> Install Grown Ups Divorce
          </button>
          <button className="grid place-items-center size-11" aria-label="Dismiss install prompt" onClick={() => setInstall(null)}>
            <X size={18} />
          </button>
        </>
      )}
    </div>
  );
}
