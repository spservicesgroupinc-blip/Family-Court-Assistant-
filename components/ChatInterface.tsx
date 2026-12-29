import { useCase } from './CaseContext';
import { failure, useRequest, useSources } from './AIControls';
import { bytes, recent } from '../services/context';
import { getSettings, LEGAL } from '../services/openRouterService';
import React, { useState, useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { CaseFile, ChatMessage } from '../types';
import { openRouterService } from '../services/openRouterService';
import { MEDIATION_STARTERS, SITUATIONS } from '../constants';
import MicButton from './MicButton';
import RichText from './RichText';

interface ChatInterfaceProps {
  files: CaseFile[];
  onEdit: (text: string) => void;
  onUpload: (file: CaseFile) => Promise<boolean>;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const formatTime = (timestamp: number) =>
  new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));

const ChatInterface: React.FC<ChatInterfaceProps> = ({ files, onUpload, onNotify, onEdit }) => {
  const { current, update } = useCase();
  const messages = current.messages;
  const request = useRequest();
  const [web, setWeb] = useState(false);
  const [includeProfile, setIncludeProfile] = useState(false);
  const [unsaved, setUnsaved] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const sources = useSources(input);
  // Remember as much of the conversation as the selected documents leave room for.
  const history = recent(messages, 33000 - bytes(sources.text));
  const situation = SITUATIONS.find((s) => s.id === current.situation);
  const [reply, setReply] = useState('');
  const [pending, setPending] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping, reply]);

  const saveProposal = async (msg: ChatMessage) => {
    if (
      await onUpload({
        id: crypto.randomUUID(),
        name: 'Proposal — ' + new Date(msg.timestamp).toLocaleString(),
        type: 'Proposal',
        origin: 'ai',
        model: msg.model,
        references: [msg.references, ...(msg.citations ?? [])].filter(Boolean).join('\n'),
        content: msg.text,
        dateAdded: Date.now(),
      })
    )
      onNotify('success', 'Proposal saved to Case Files.');
  };

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || isTyping || unsaved.length) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };

    if (sources.problem) return;
    setIsTyping(true);
    setReply('');
    setPending(textToSend);
    const run = request.start();
    try {
      const response = await openRouterService.chatWithExpert(
        textToSend,
        (situation ? 'Situation chosen by the user: ' + situation.label + '\n' : '') +
          sources.text +
          (includeProfile ? '\nProfile: ' + JSON.stringify(current.profile) : ''),
        history,
        { ...run, onText: setReply },
        web,
      );
      run.signal.throwIfAborted();
      const next: ChatMessage[] = [
        ...messages,
        userMsg,
        {
          id: crypto.randomUUID(),
          role: 'model',
          text: response.text,
          timestamp: Date.now(),
          model: response.model,
          references: sources.receipt,
          citations: response.sources.map((s) => s.uri),
        },
      ];
      if (!(await update({ messages: next }))) setUnsaved(next);
      setInput('');
    } catch (e) {
      onNotify('error', failure(e));
    } finally {
      request.finish();
      setIsTyping(false);
      setPending('');
      setReply('');
    }
  };

  return (
    <div className="coach flex flex-col h-full max-w-4xl mx-auto px-6 md:px-10 pt-8 pb-4 md:pb-8">
      <header className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-2 shrink-0">
        <div>
          <p className="text-xs font-medium text-legal-600 mb-1.5">
            {situation ? situation.label + '. ' : ''}Private coaching, saved in this browser
          </p>
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-legal-900 tracking-tight">
            Work through a disagreement
          </h1>
        </div>
        <p className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
          {history.length} of {messages.length} messages included
          {messages.length > 0 && !unsaved.length && (
            <button
              disabled={isTyping}
              className="ml-2 underline"
              onClick={() => {
                if (window.confirm('Delete this case conversation?')) update({ messages: [] });
              }}
            >
              Clear
            </button>
          )}
        </p>
      </header>

      {/* Editorial Transcript Stream (no cheap green handshake avatar bubbles) */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto legal-scroll py-6 space-y-6 pr-1">
        {(unsaved.length ? unsaved : messages).map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div className="flex items-center gap-2 mb-1.5 px-1 text-xs text-slate-500">
                <span className="font-semibold text-legal-800">{isUser ? 'You' : 'Private coach'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTime(msg.timestamp)}</span>
              </div>
              <div
                className={`max-w-[92%] md:max-w-[80%] px-5 py-4 rounded-lg text-sm md:text-[15px] leading-[1.65] whitespace-pre-wrap ${
                  isUser ? 'bg-legal-900 text-white' : 'bg-white text-slate-800 border border-slate-200'
                }`}
              >
                {isUser ? msg.text : <RichText text={msg.text} />}
                {!isUser && (
                  <div className="text-xs text-slate-600 mt-3 break-words">
                    <button type="button" className="block underline mb-2" onClick={() => onEdit(msg.text)}>
                      Edit privately
                    </button>
                    {msg.model} {msg.references && <p>{msg.references}</p>}{' '}
                    {msg.citations?.map((url) => (
                      <a key={url} className="block underline" target="_blank" rel="noreferrer" href={url}>
                        {url}
                      </a>
                    ))}
                    <button
                      type="button"
                      className="underline block mt-1"
                      onClick={() => saveProposal(msg)}
                    >
                      Save as proposal
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {messages.length === 0 && !isTyping && (
          <div className="pt-2">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Choose a starting point or paste a message. Nothing goes to the other parent.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MEDIATION_STARTERS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => setInput(starter.prompt)}
                  className="text-left p-3.5 bg-white border border-slate-200 hover:border-legal-400 rounded-md transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-legal-900 mb-1">{starter.label}</p>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{starter.prompt}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {isTyping && (
          <div className="flex flex-col items-start">
            {pending && (
              <div className="self-end max-w-[92%] md:max-w-[80%] mb-6 px-5 py-4 rounded-lg text-sm md:text-[15px] leading-[1.65] whitespace-pre-wrap bg-legal-900 text-white">
                {pending}
              </div>
            )}
            <div className="flex items-center gap-2 mb-1.5 px-1 text-xs text-slate-500">
              <span className="font-semibold text-legal-800">Private coach</span>
              <span aria-hidden="true">·</span>
              <span>Drafting response…</span>
            </div>
            <div className="max-w-[92%] md:max-w-[80%] px-5 py-4 rounded-lg text-sm md:text-[15px] leading-[1.65] whitespace-pre-wrap bg-white text-slate-800 border border-slate-200">
              {reply ? <RichText text={reply} /> : <span className="animate-pulse">Taking that in…</span>}
            </div>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="pt-2 border-t border-slate-200 shrink-0 max-h-[52%] overflow-auto"
      >
        {request.controls}
        {unsaved.length > 0 && (
          <button
            type="button"
            className="underline"
            onClick={async () => {
              if (await update({ messages: unsaved })) setUnsaved([]);
            }}
          >
            Retry saving conversation
          </button>
        )}
        {sources.picker}
        <div className="flex flex-wrap gap-3 py-1 text-xs">
          <label>
            <input
              type="checkbox"
              checked={includeProfile}
              onChange={(e) => setIncludeProfile(e.target.checked)}
            />{' '}
            Include profile
          </label>
          {getSettings().model === LEGAL && (
            <label>
              <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} /> Paid search
              • shares chat context with search
            </label>
          )}
        </div>
        <div className="flex items-end gap-2.5 bg-white border border-slate-300 focus-within:border-legal-600 rounded-3xl p-2.5 transition-colors">
          <textarea
            aria-label="Describe the dispute or ask for a settlement proposal"
            rows={2}
            disabled={isTyping || !!unsaved.length}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Describe the dispute, paste a message to de-escalate, or request a settlement proposal…"
            className="min-w-0 flex-1 px-2.5 py-2 text-sm md:text-base text-slate-900 placeholder:text-slate-400 outline-none resize-none max-h-36 leading-relaxed"
          />
          <MicButton value={input} onText={setInput} onError={(m) => onNotify('error', m)} />
          <button
            type="submit"
            disabled={!input.trim() || isTyping || !!sources.problem || !!unsaved.length}
            aria-label="Ask private coach"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] disabled:opacity-40 text-white text-sm font-semibold rounded-full min-h-11 transition-all duration-150 shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Ask coach</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatInterface;
