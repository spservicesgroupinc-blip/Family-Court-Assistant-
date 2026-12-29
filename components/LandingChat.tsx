import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import type { ChatMessage, Situation, ViewMode } from '../types';
import { openRouterService } from '../services/openRouterService';
import { mentionsDanger, readSignals } from '../services/signals';
import { recent } from '../services/context';
import { failure, useRequest } from './AIControls';
import { Safety } from './FamilyStart';
import MicButton from './MicButton';
import RichText from './RichText';

export type Conversation = { messages: ChatMessage[]; situation?: Situation; safety?: boolean };
export const CHAT_KEY = 'landingChat';
const INVITE_AFTER = 6;
const STALL = 20000;

export function storedConversation(): Conversation {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) ?? '');
    if (Array.isArray(saved?.messages)) return saved;
  } catch {
    /* nothing saved in this tab */
  }
  return { messages: [] };
}

export function MessageBox({
  value,
  onChange,
  onSend,
  busy = false,
  label,
  rows = 2,
  welcome = false,
}: {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  busy?: boolean;
  label: string;
  rows?: number;
  welcome?: boolean;
}) {
  const [notice, setNotice] = useState('');
  return (
    <form
      className="message-box text-left"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim() && !busy) onSend();
      }}
    >
      <div className={welcome ? 'intro-chat' : 'bg-white border border-slate-300 focus-within:border-legal-600 rounded-3xl p-2.5 transition-colors'}>
        <textarea
          aria-label={label}
          placeholder={label}
          rows={rows}
          maxLength={6000}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setNotice('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="block w-full px-3 py-2 text-base md:text-lg text-slate-900 placeholder:text-slate-500 outline-none resize-none leading-relaxed"
        />
        <div className="flex items-center justify-end gap-2">
          <MicButton value={value} onText={onChange} onError={setNotice} />
          <button
            type="submit"
            disabled={!value.trim() || busy}
            aria-label="Send"
            title="Send"
            className="size-11 inline-flex items-center justify-center bg-legal-900 hover:bg-legal-800 active:scale-[0.98] disabled:opacity-40 text-white rounded-full transition-all duration-150 cursor-pointer disabled:cursor-default"
          >
            <ArrowUp className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      {notice && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {notice}
        </p>
      )}
    </form>
  );
}

type Props = {
  conversation: Conversation;
  onConversation: (next: Conversation) => void;
  opening: { text: string } | null;
  hidden: boolean;
  onJoin: () => void;
  onReset: () => void;
  onNavigate: (view: ViewMode) => void;
};

export default function LandingChat({
  conversation,
  onConversation,
  opening,
  hidden,
  onJoin,
  onReset,
  onNavigate,
}: Props) {
  const { messages, situation, safety } = conversation;
  const [input, setInput] = useState('');
  const [pending, setPending] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [inviteClosed, setInviteClosed] = useState(false);
  const request = useRequest();
  const scroller = useRef<HTMLDivElement>(null);
  const opened = useRef<object | null>(null);
  const busy = !!pending;
  const turns = messages.filter((m) => m.role === 'user').length;

  const send = async (text: string) => {
    text = text.trim();
    if (!text || busy) return;
    setInput('');
    setError('');
    setReply('');
    setPending(text);
    const danger = safety || mentionsDanger(text);
    if (danger && !safety) onConversation({ ...conversation, safety: true });
    const run = request.start();
    const sentAt = Date.now();
    try {
      const ask = (signal: AbortSignal, onWords?: () => void) =>
        openRouterService.welcome(text, recent(messages, 30000), turns + 1, {
          ...run,
          signal,
          onText: (partial) => {
            onWords?.();
            setReply(readSignals(partial).text);
          },
        });
      // The free service can stall on one model. If no words arrive, ask once more.
      const stalled = new AbortController();
      const timer = setTimeout(() => stalled.abort(), STALL);
      const result = await ask(AbortSignal.any([run.signal, stalled.signal]), () => clearTimeout(timer))
        .catch((e) => {
          if (!stalled.signal.aborted || run.signal.aborted) throw e;
          return ask(run.signal);
        })
        .finally(() => clearTimeout(timer));
      run.signal.throwIfAborted();
      const signals = readSignals(result.text);
      if (!signals.text) throw new Error('The reply came back empty. Please send that again.');
      onConversation({
        situation: signals.situation ?? situation,
        safety: danger || signals.safety,
        messages: [
          ...messages,
          { id: crypto.randomUUID(), role: 'user', text, timestamp: sentAt },
          {
            id: crypto.randomUUID(),
            role: 'model',
            text: signals.text,
            timestamp: Date.now(),
            model: result.model,
          },
        ],
      });
    } catch (e) {
      setInput((current) => current || text);
      setError(failure(e));
    } finally {
      request.finish();
      setPending('');
      setReply('');
    }
  };

  // The first message is written on the landing page and handed over once.
  useEffect(() => {
    if (!opening || opened.current === opening) return;
    // Deferred so React's development remount cannot cancel the first request.
    const timer = setTimeout(() => {
      opened.current = opening;
      send(opening.text);
    });
    return () => clearTimeout(timer);
  }, [opening]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length, pending, error, hidden, safety]);
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight;
  }, [reply]);

  const bubble = 'max-w-[92%] md:max-w-[82%] px-5 py-4 rounded-lg leading-[1.65] whitespace-pre-wrap break-words';
  const mine = `${bubble} bg-legal-900 text-white self-end`;
  const theirs = `${bubble} bg-white border border-slate-200 text-slate-800 self-start`;

  return (
    <section
      hidden={hidden}
      aria-label="Free private conversation"
      className={hidden ? '' : 'flex-1 min-h-0 flex flex-col w-full max-w-3xl mx-auto px-4 md:px-6'}
    >
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 py-2 border-b border-slate-200 text-sm">
        <h1 className="font-serif text-lg font-semibold text-legal-900">Your free conversation</h1>
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (messages.length && !window.confirm('Delete this conversation and start over?')) return;
              onReset();
            }}
            className="min-h-11 text-slate-600 hover:text-legal-900 underline underline-offset-4 disabled:opacity-50 cursor-pointer"
          >
            Start over
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={onJoin}
              className="min-h-11 font-semibold text-legal-900 underline underline-offset-4 disabled:opacity-50 cursor-pointer"
            >
              Save and continue
            </button>
          )}
        </div>
      </div>

      <div
        ref={scroller}
        tabIndex={0}
        aria-label="Messages"
        className="flex-1 min-h-0 overflow-y-auto legal-scroll py-6 pr-1"
      >
        <div role="log" className="flex flex-col gap-5">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? mine : theirs}>
              <span className="sr-only">{m.role === 'user' ? 'You: ' : 'AI: '}</span>
              {m.role === 'user' ? m.text : <RichText text={m.text} />}
            </div>
          ))}
        </div>
        {pending && (
          <div className="flex flex-col gap-5 mt-5">
            <div className={mine + ' rise'}>{pending}</div>
            <div className={theirs + ' rise'} style={{ '--i': 5 } as React.CSSProperties}>
              {reply ? (
                <RichText text={reply} />
              ) : (
                <span className="text-slate-600 animate-pulse">Taking that in…</span>
              )}
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-5 p-4 rounded-md bg-red-50 text-red-800 text-sm">
            {error} Your message is still in the box.
          </p>
        )}
        {safety && <Safety go={onNavigate} expanded />}
        {!safety && !busy && !inviteClosed && turns >= INVITE_AFTER && (
          <aside className="rise mt-6 p-5 bg-brass-50 border border-brass-200 rounded-md">
            <h2 className="font-serif text-xl font-semibold text-legal-900">Want to keep this?</h2>
            <p className="mt-1.5 text-slate-700">
              Create an account to save this conversation and keep working on it. Or keep talking here for free.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onJoin}
                className="min-h-11 px-5 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 cursor-pointer"
              >
                Save and continue
              </button>
              <button
                type="button"
                onClick={() => setInviteClosed(true)}
                className="min-h-11 text-sm font-semibold text-legal-800 underline underline-offset-4 cursor-pointer"
              >
                Keep talking
              </button>
            </div>
          </aside>
        )}
      </div>

      <div className="shrink-0 pb-3">
        {busy && request.controls}
        <MessageBox value={input} onChange={setInput} onSend={() => send(input)} busy={busy} label="Type or talk…" />
        <p className="mt-2 text-xs text-slate-600">
          This is AI, not a lawyer, and it can be wrong. Messages go to OpenRouter and its AI providers.
        </p>
      </div>
    </section>
  );
}
