import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { SITUATIONS } from '../constants';
import type { Situation } from '../types';
import { authenticate } from './Shared';
import Sheet from './Sheet';
import { failure } from './AIControls';

type Props = {
  start: 'register' | 'login';
  situation?: Situation;
  hasConversation: boolean;
  onJoined: (situation?: Situation) => Promise<void>;
  onClose: () => void;
};

const inputStyle =
  'mt-1.5 w-full min-h-11 px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-base text-slate-900';

export default function JoinDialog({ start, situation, hasConversation, onJoined, onClose }: Props) {
  const authenticated = useRef(false);
  const [mode, setMode] = useState(start);
  const [choice, setChoice] = useState(situation);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const creating = mode === 'register';

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setAttempt(attempt + 1);
    try {
      // If only the save failed last time, do not try to create the same account again.
      if (!authenticated.current)
        await authenticate(mode, String(form.get('name')), String(form.get('password')));
      authenticated.current = true;
      await onJoined(creating ? choice : situation);
    } catch (e) {
      setError(failure(e));
      setBusy(false);
    }
  };

  return (
    <Sheet side="bottom" labelledBy="join-title" locked={busy} onClose={onClose}>
      {(close) => (
        <div className="px-5 pt-2 pb-6 md:p-8">
      <div data-grab className="flex items-start justify-between gap-4 touch-none md:touch-auto">
        <h2 id="join-title" className="font-serif text-2xl md:text-3xl font-bold text-legal-900">
          {creating ? 'Create your account' : 'Welcome back'}
        </h2>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={close}
          className="min-h-11 min-w-11 -mt-2 -mr-2 inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
      {hasConversation && (
        <p className="mt-2 text-slate-600">Your conversation comes with you. You won’t have to repeat it.</p>
      )}

      <form onSubmit={submit} className="mt-6 space-y-5">
        {creating && (
          <fieldset>
            <legend className="text-sm font-semibold text-slate-800 mb-2">Where are you right now?</legend>
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {SITUATIONS.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center sm:items-start gap-2.5 sm:gap-3 min-h-12 p-3 sm:p-3.5 border border-slate-200 rounded-md cursor-pointer hover:border-legal-400 has-checked:border-legal-700 has-checked:bg-legal-50 has-focus-visible:outline-2 has-focus-visible:outline-brass-600"
                >
                  <input
                    type="radio"
                    name="situation"
                    required
                    value={s.id}
                    checked={choice === s.id}
                    onChange={() => setChoice(s.id)}
                    className="sm:mt-1 shrink-0 accent-legal-900"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-legal-900">{s.label}</span>
                    <span className="hidden sm:block text-sm text-slate-600 mt-0.5">{s.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <label className="block text-sm font-semibold text-slate-800">
          Username
          <input
            name="name"
            required
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9_\-]+"
            title="Letters, numbers, _ or -"
            autoComplete="username"
            className={inputStyle}
          />
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete={creating ? 'new-password' : 'current-password'}
            aria-describedby="password-help"
            className={inputStyle}
          />
          <span id="password-help" className="block mt-1.5 text-sm font-normal text-slate-600">
            At least 12 characters. It can’t be recovered, so keep it somewhere safe.
          </span>
        </label>
        {error && (
          <p key={attempt} role="alert" className="text-sm text-red-700 animate-gentle-shake">
            {error}
          </p>
        )}
        <button
          disabled={busy}
          className="w-full min-h-12 px-5 bg-legal-900 hover:bg-legal-800 disabled:opacity-60 text-white font-semibold rounded-md transition-colors cursor-pointer"
        >
          {busy ? 'One moment…' : creating ? 'Create account' : 'Sign in'}
        </button>
        <p className="text-sm text-slate-600">
          Your conversation and case are kept in this browser, so anyone who uses it could open them.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setMode(creating ? 'login' : 'register');
            setError('');
          }}
          className="min-h-11 text-sm font-semibold text-legal-800 underline underline-offset-4 cursor-pointer"
        >
          {creating ? 'I already have an account' : 'Create a new account'}
        </button>
      </form>
        </div>
      )}
    </Sheet>
  );
}
