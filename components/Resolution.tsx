import React, { useState } from 'react';
import ChatInterface from './ChatInterface';
import Shared, { Composer } from './Shared';
import { Costs, Exit, Safety } from './FamilyStart';
import Pricing from './Pricing';
import type { CaseFile, ViewMode } from '../types';
import './resolution.css';

type Props = {
  go: (view: ViewMode) => void;
  files: CaseFile[];
  onUpload: (file: CaseFile) => Promise<boolean>;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
};

const modes = ['Coach', 'Reply', 'Together', 'Costs', 'Safety'] as const;

export default function Resolution({ go, ...chat }: Props) {
  const [mode, setMode] = useState<(typeof modes)[number]>('Coach');
  const [reply, setReply] = useState('');
  const navigate = (view: ViewMode) => (view === 'assistant' ? setMode('Coach') : go(view));
  return (
    <div className="h-full flex flex-col">
      <nav
        aria-label="Resolution tools"
        className="no-print flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-6 text-xs text-legal-700"
      >
        <div className="flex items-center gap-3 sm:gap-5 overflow-x-auto">
          {modes.map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              className="min-h-11 shrink-0 py-3 border-b-2 border-transparent aria-pressed:border-brass-600 aria-pressed:font-semibold"
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
        <Exit />
      </nav>
      <div className="min-h-0 flex-1">
        {mode === 'Coach' && (
          <ChatInterface
            {...chat}
            onEdit={(text) => {
              if (reply && !window.confirm('Replace the unsent private reply?')) return;
              setReply(text);
              setMode('Reply');
            }}
          />
        )}
        {mode === 'Together' && <Shared go={navigate} />}
        {mode !== 'Coach' && mode !== 'Together' && (
          <div className="h-full overflow-y-auto legal-scroll">
            <div className="max-w-4xl mx-auto px-6 md:px-10 pb-9">
              {mode === 'Reply' && (
                <div className="family">
                  <Composer initial={reply} onChange={setReply} go={navigate} />
                </div>
              )}
              {mode === 'Costs' && (
                <>
                  <section className="prices pt-8">
                    <Pricing />
                  </section>
                  <Costs />
                </>
              )}
              {mode === 'Safety' && <Safety go={navigate} expanded />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
