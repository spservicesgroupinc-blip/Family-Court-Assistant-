import React, { useState, useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import { CaseFile, ChatMessage } from '../types';
import { geminiService } from '../services/geminiService';
import { MEDIATION_STARTERS } from '../constants';

interface ChatInterfaceProps {
  files: CaseFile[];
  onUpload: (file: CaseFile) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const formatTime = (timestamp: number) =>
  new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));

const ChatInterface: React.FC<ChatInterfaceProps> = ({ files, onUpload, onNotify }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'model',
      text: 'I am ready to help you de-escalate disputes, prepare BIFF communications, and draft fair settlement proposals aligned with the Indiana Parenting Time Guidelines. Describe the current issue or pick a starting prompt below.',
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSaveProposal = (title: string, content: string) => {
    const newFile: CaseFile = {
      id: Date.now().toString(),
      name: title,
      type: 'Proposal',
      content,
      dateAdded: Date.now(),
    };
    onUpload(newFile);
    onNotify('success', `Saved proposal "${title}" to Case Files.`);
  };

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || isTyping) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };

    const nextHistory = messages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setIsTyping(true);

    try {
      const responseText = await geminiService.chatWithExpert(
        userMsg.text,
        files,
        nextHistory,
        handleSaveProposal
      );
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: responseText,
          timestamp: Date.now(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: 'Connection interrupted while preparing a response. Please try sending your message again.',
          timestamp: Date.now(),
        },
      ]);
      onNotify('error', 'Could not reach the mediation assistant.');
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto px-6 md:px-10 pt-8 pb-[76px] md:pb-8">
      <header className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-2 shrink-0">
        <div>
          <p className="text-xs font-medium text-legal-600 mb-1.5">
            Neutral Mediation · BIFF Communication &amp; Settlement Drafting
          </p>
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-legal-900 tracking-tight">
            Conflict Resolution Center
          </h1>
        </div>
        <p className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
          Grounded in {files.length} {files.length === 1 ? 'case file' : 'case files'}
        </p>
      </header>

      {/* Editorial Transcript Stream (no cheap green handshake avatar bubbles) */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto legal-scroll py-6 space-y-6 pr-1"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-2 mb-1.5 px-1 text-xs text-slate-500">
                <span className="font-semibold text-legal-800">
                  {isUser ? 'You' : 'Resolution Mediator'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTime(msg.timestamp)}</span>
              </div>
              <div
                className={`max-w-[92%] md:max-w-[80%] px-5 py-4 rounded-lg text-sm md:text-[15px] leading-[1.65] whitespace-pre-wrap ${
                  isUser
                    ? 'bg-legal-900 text-white'
                    : 'bg-white text-slate-800 border border-slate-200'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {messages.length === 1 && !isTyping && (
          <div className="pt-2">
            <p className="text-xs font-medium text-slate-500 mb-2.5">Suggested starting prompts</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MEDIATION_STARTERS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => sendMessage(starter.prompt)}
                  className="text-left p-3.5 bg-white border border-slate-200 hover:border-legal-400 rounded-md transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-legal-900 mb-1">{starter.label}</p>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {starter.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {isTyping && (
          <div className="flex flex-col items-start" aria-live="polite">
            <div className="flex items-center gap-2 mb-1.5 px-1 text-xs text-slate-500">
              <span className="font-semibold text-legal-800">Resolution Mediator</span>
              <span aria-hidden="true">·</span>
              <span>Drafting response…</span>
            </div>
            <div className="w-64 bg-white border border-slate-200 rounded-lg p-4 space-y-2 animate-pulse">
              <div className="h-3 bg-slate-200 rounded w-5/6" />
              <div className="h-3 bg-slate-100 rounded w-3/5" />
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
        className="pt-4 border-t border-slate-200 shrink-0"
      >
        <div className="flex items-end gap-2.5 bg-white border border-slate-300 focus-within:border-legal-600 rounded-lg p-2 transition-colors">
          <textarea
            aria-label="Describe the dispute or ask for a settlement proposal"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Describe the dispute, paste a message to de-escalate, or request a settlement proposal…"
            className="flex-1 px-2.5 py-2 text-sm md:text-base text-slate-900 placeholder:text-slate-400 outline-none resize-none max-h-36 leading-relaxed"
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            aria-label="Send message"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] disabled:opacity-40 text-white text-sm font-semibold rounded-md transition-all duration-150 shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatInterface;
