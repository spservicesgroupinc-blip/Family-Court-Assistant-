/// <reference types="vite/client" />
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import AppStatus from './components/AppStatus';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(registration => {
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine && Date.now() - checked > 3600000) {
        checked = Date.now();
        registration.update().catch(() => console.warn('Could not check for an app update.'));
      }
    });
  }).catch(() => console.warn('Offline support unavailable.'));
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <AppStatus />
    <div className="min-h-0 flex-1"><App /></div>
  </React.StrictMode>
);