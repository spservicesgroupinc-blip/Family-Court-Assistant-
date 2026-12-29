import React, { useEffect } from 'react';

interface DisclaimerModalProps {
  isOpen: boolean;
  onAccept: () => void;
}

const DisclaimerModal: React.FC<DisclaimerModalProps> = ({ isOpen, onAccept }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onAccept();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onAccept]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclaimer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-legal-950/60 backdrop-blur-[2px] p-4"
    >
      <div className="bg-white rounded-lg border border-slate-200 max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 md:p-8 animate-sheet-enter">
        <p className="text-xs font-medium text-brass-700 mb-2">Pro Se Notice · Indiana Law</p>
        <h2
          id="disclaimer-title"
          className="font-serif text-2xl font-bold text-legal-900 mb-4"
        >
          Legal Information Disclaimer
        </h2>
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed mb-6 max-h-64 overflow-y-auto legal-scroll pr-1">
          <p className="text-slate-900 font-medium">
            Grown Ups Divorce is not a law firm and does not provide legal advice.
          </p>
          <p>
            This workspace uses AI reasoning to assist with Indiana family law research, case file
            organization, and draft preparation. Using this tool does not create an attorney-client
            relationship.
          </p>
          <p>
            Family law outcomes depend on specific facts, local court rules, and current Indiana
            Code amendments. Always verify every statutory citation, case reference, and draft
            pleading independently or with a licensed Indiana attorney prior to filing.
          </p>
        </div>
        <button
          type="button"
          onClick={onAccept}
          className="w-full py-3 px-4 bg-legal-900 hover:bg-legal-800 active:scale-[0.99] text-white text-sm font-semibold rounded-md transition-all duration-150 cursor-pointer"
        >
          I Understand &amp; Continue
        </button>
      </div>
    </div>
  );
};

export default DisclaimerModal;