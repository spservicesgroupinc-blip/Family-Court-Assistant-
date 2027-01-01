import React, { useRef, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { SITUATIONS } from '../constants';
import type { Situation } from '../types';
import {
  loginAccount,
  registerAccount,
  validateAuthInputs,
  type AuthSessionResult,
} from '../services/authService';
import Sheet from './Sheet';
import { failure } from './AIControls';

type Props = {
  start: 'register' | 'login';
  situation?: Situation;
  hasConversation: boolean;
  onJoined: (situation?: Situation, authResult?: AuthSessionResult) => Promise<void>;
  onClose: () => void;
};

const inputStyle =
  'mt-1.5 w-full min-h-11 px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-base text-slate-900 placeholder:text-slate-400 outline-none transition-colors';

export default function JoinDialog({ start, situation, hasConversation, onJoined, onClose }: Props) {
  const authResultRef = useRef<AuthSessionResult | null>(null);
  const [mode, setMode] = useState(start);
  const [choice, setChoice] = useState(situation);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const creating = mode === 'register';

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const validation = validateAuthInputs({ mode, email, username, password });
    if (creating && !choice) {
      validation.situation = 'Select the option that best matches where you are right now.';
    }
    setFieldErrors(validation);
    setError('');
    if (Object.keys(validation).length > 0) {
      setAttempt((a) => a + 1);
      return;
    }

    setBusy(true);
    setAttempt((a) => a + 1);
    try {
      if (!authResultRef.current) {
        authResultRef.current = creating
          ? await registerAccount({
              email: email.trim(),
              username: username.trim(),
              displayName: username.trim(),
              password,
            })
          : await loginAccount({ email: email.trim(), password });
      }
      await onJoined(creating ? choice : situation, authResultRef.current);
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
          {hasConversation ? (
            <p className="mt-2 text-slate-600">
              Your conversation and case files link directly to your Google Sheets account and Drive folder.
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              {creating
                ? 'Your account links via Google Sheets and stores all submitted documents in your Drive folder.'
                : 'Sign in with your email or username to sync your cases and documents.'}
            </p>
          )}

          <form onSubmit={submit} noValidate className="mt-6 space-y-5">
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
                        value={s.id}
                        checked={choice === s.id}
                        onChange={() => {
                          setChoice(s.id);
                          setFieldErrors((prev) => ({ ...prev, situation: '' }));
                        }}
                        className="sm:mt-1 shrink-0 accent-legal-900"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-legal-900">{s.label}</span>
                        <span className="hidden sm:block text-sm text-slate-600 mt-0.5">{s.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {fieldErrors.situation && (
                  <p role="alert" className="mt-1.5 text-sm text-red-700">
                    {fieldErrors.situation}
                  </p>
                )}
              </fieldset>
            )}

            <div>
              <label htmlFor="join-email" className="block text-sm font-semibold text-slate-800">
                {creating ? 'Email address' : 'Email or username'}
              </label>
              <input
                id="join-email"
                name="email"
                type={creating ? 'email' : 'text'}
                inputMode={creating ? 'email' : 'text'}
                autoComplete={creating ? 'email' : 'username'}
                placeholder={creating ? 'alex@example.com' : 'alex@example.com or username'}
                value={email}
                disabled={busy}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'join-email-err' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, email: '' }));
                }}
                className={inputStyle}
              />
              {fieldErrors.email && (
                <p id="join-email-err" role="alert" className="mt-1.5 text-sm text-red-700">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {creating && (
              <div>
                <label htmlFor="join-username" className="block text-sm font-semibold text-slate-800">
                  Username
                </label>
                <input
                  id="join-username"
                  name="name"
                  type="text"
                  autoComplete="username"
                  placeholder="Letters, numbers, _ or -"
                  value={username}
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? 'join-user-err' : undefined}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, username: '' }));
                  }}
                  className={inputStyle}
                />
                {fieldErrors.username && (
                  <p id="join-user-err" role="alert" className="mt-1.5 text-sm text-red-700">
                    {fieldErrors.username}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="join-password" className="block text-sm font-semibold text-slate-800">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="join-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={creating ? 'new-password' : 'current-password'}
                  placeholder={creating ? 'At least 8 characters' : 'Enter your password'}
                  value={password}
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'join-pass-err' : 'password-help'}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  className="w-full min-h-11 pl-3.5 pr-12 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-base text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-10 min-w-10 inline-flex items-center justify-center text-slate-500 hover:text-legal-900 rounded cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
              {fieldErrors.password ? (
                <p id="join-pass-err" role="alert" className="mt-1.5 text-sm text-red-700">
                  {fieldErrors.password}
                </p>
              ) : (
                <span id="password-help" className="block mt-1.5 text-sm font-normal text-slate-600">
                  At least 8 characters. Stored hashed in your linked Google Sheet.
                </span>
              )}
            </div>

            {error && (
              <p key={attempt} role="alert" className="text-sm text-red-700 animate-gentle-shake">
                {error}
              </p>
            )}
            <button
              disabled={busy}
              className="w-full min-h-12 px-5 bg-legal-900 hover:bg-legal-800 disabled:opacity-60 text-white font-semibold rounded-md transition-colors cursor-pointer"
            >
              {busy ? 'One moment…' : creating ? 'Create account & continue' : 'Sign in to workspace'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMode(creating ? 'login' : 'register');
                setFieldErrors({});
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
