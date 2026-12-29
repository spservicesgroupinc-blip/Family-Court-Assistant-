import React from 'react';
import { X } from 'lucide-react';

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

interface ToastProps {
  notice: ToastNotice | null;
  onDismiss: () => void;
}

const Toast: React.FC<ToastProps> = ({ notice, onDismiss }) => {
  if (!notice) return null;

  const toneStyles =
    notice.tone === 'error'
      ? 'bg-red-50 border-red-200 text-red-900'
      : notice.tone === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
      : 'bg-legal-900 border-legal-800 text-white';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 max-w-sm border rounded-lg px-4 py-3 flex items-center justify-between gap-4 animate-sheet-enter no-print ${toneStyles}`}
    >
      <p className="text-sm font-medium leading-snug">{notice.message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 opacity-70 hover:opacity-100 rounded transition-opacity cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
};

export default Toast;
