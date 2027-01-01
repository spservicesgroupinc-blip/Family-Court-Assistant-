import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import './landing-brand.css';
import { ArrowRight, ChevronDown, Sprout } from 'lucide-react';
import type { ChatMessage, Situation, ViewMode } from '../types';
import type { AuthSessionResult } from '../services/authService';
import { SITUATIONS } from '../constants';
import { Costs, Exit } from './FamilyStart';
import JoinDialog from './JoinDialog';
import PhotoSection from './PhotoSection';
import Pricing from './Pricing';
import LandingChat, { CHAT_KEY, MessageBox, storedConversation, type Conversation } from './LandingChat';
const chatPhoto = new URL('../assets/brand/chat.webp', import.meta.url).href;
const costPhoto = new URL('../assets/brand/cost.webp', import.meta.url).href;
const toolsPhoto = new URL('../assets/brand/tools.webp', import.meta.url).href;
const stepsPhoto = new URL('../assets/brand/steps.webp', import.meta.url).href;
const faqPhoto = new URL('../assets/brand/faq.webp', import.meta.url).href;

interface LandingPageProps {
  onEnter: (initialView?: ViewMode) => void;
  onJoin: (messages: ChatMessage[], situation?: Situation, authResult?: AuthSessionResult) => Promise<void>;
}

const FAQS = [
  {
    q: 'Can we get divorced without going to court?',
    a: 'Every Indiana divorce is filed with a court, and a judge has to approve your agreement. But it doesn’t have to be a fight. If you agree on everything and both sign a waiver, a judge may finish it without a final hearing once 60 days have passed since filing. If there is abuse, threats or hidden money, asking a court for protection may be the right choice.',
  },
  {
    q: 'Can I start without the other parent?',
    a: 'Yes. You can work on a reply or proposal yourself, including if you never married. You choose what to share.',
  },
  {
    q: 'What if contact is unsafe or restricted?',
    a: 'Do not send an invitation or use shared tools. Open Safety under Resolution for independent support. Quick exit leaves this site but does not erase your browsing history.',
  },
  {
    q: 'Does Grown Ups Divorce replace an attorney?',
    a: 'No. This app helps organize information and prepare drafts. It does not provide legal advice. Check AI responses and citations before relying on them.',
  },
  {
    q: 'Where are my case files and personal details stored?',
    a: 'Your browser stores files, drafts, private chats and profile details locally. Your account and anything you share with the other parent are stored on our server. AI requests send prompts and case information to OpenRouter and its providers. Paid web searches may also send queries to search providers.',
  },
  {
    q: 'Which Indiana authorities does the workspace reference?',
    a: 'Research and drafting workflows focus specifically on Indiana Code Title 31, the Indiana Parenting Time Guidelines, Indiana Trial Rules, and decisions from the Indiana Supreme Court and Court of Appeals.',
  },
];

const playPhoto = new URL('../assets/brand/play.webp', import.meta.url).href;
const walkPhoto = new URL('../assets/brand/together.webp', import.meta.url).href;

// Lets the message box travel between the page and the conversation where the browser supports it.
const glide = (change: () => void) => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !document.startViewTransition) change();
  else document.startViewTransition(() => flushSync(change));
};

const LandingPage: React.FC<LandingPageProps> = ({ onEnter, onJoin }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [conversation, setConversation] = useState(storedConversation);
  const [talking, setTalking] = useState(() => conversation.messages.length > 0);
  const [input, setInput] = useState('');
  const [picked, setPicked] = useState<Situation>();
  const [opening, setOpening] = useState<{ text: string } | null>(null);
  const [chatId, setChatId] = useState(0);
  const [joining, setJoining] = useState<'register' | 'login' | null>(null);
  const returning = localStorage.getItem('hasVisited') === 'true';
  const started = conversation.messages.length > 0 || !!opening;

  const saveConversation = (next: Conversation) => {
    setConversation(next);
    sessionStorage.setItem(CHAT_KEY, JSON.stringify(next));
  };
  const begin = () => {
    if (picked) saveConversation({ ...conversation, situation: picked });
    glide(() => {
      setOpening({ text: input });
      setInput('');
      setTalking(true);
    });
  };
  const reset = () => {
    sessionStorage.removeItem(CHAT_KEY);
    setConversation({ messages: [] });
    setOpening(null);
    setPicked(undefined);
    setChatId(chatId + 1);
    setTalking(false);
  };
  // Workspace links ask first-time visitors to create an account.
  const enter = (view: ViewMode) => (returning ? onEnter(view) : setJoining('register'));

  return (
    <div
      className={`landing-brand h-full w-full text-slate-900 ${
        talking ? 'flex flex-col overflow-hidden' : 'overflow-y-auto legal-scroll'
      }`}
    >
      <header className="brand-header">
        <div className="brand-bar">
          <a
            href="#top"
            onClick={() => talking && glide(() => setTalking(false))}
            className="brand-logo"
          >
            <img alt="" src="/grown-ups.svg" />
            <span>Grown Ups <strong>Divorce</strong></span>
          </a>

          <nav
            aria-label="Primary"
            className={`${talking ? 'hidden' : 'hidden lg:flex'} items-center gap-8 text-sm font-medium text-legal-200`}
          >
            <a
              href="#overview"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              How it helps
            </a>
            <a
              href="#costs"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              The Cost
            </a>
            <a
              href="#capabilities"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#process"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Process
            </a>
            <a
              href="#questions"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Questions
            </a>
          </nav>

          <div className="brand-actions">
            <Exit icon />
            <button
              type="button"
              onClick={() => (returning ? onEnter('dashboard') : setJoining('login'))}
            >
              {returning ? <><span className="return-label">Open </span>Workspace</> : 'Sign in'}
            </button>
          </div>
        </div>
      </header>

      {started && (
        <React.Fragment key={chatId}>
        <LandingChat
          conversation={conversation}
          onConversation={saveConversation}
          opening={opening}
          hidden={!talking}
          onJoin={() => setJoining('register')}
          onReset={reset}
          onNavigate={enter}
        />
        </React.Fragment>
      )}
      {joining && (
        <JoinDialog
          start={joining}
          situation={conversation.situation}
          hasConversation={conversation.messages.length > 0}
          onClose={() => setJoining(null)}
          onJoined={async (situation, authResult) => {
            await onJoin(conversation.messages, situation, authResult);
            sessionStorage.removeItem(CHAT_KEY);
          }}
        />
      )}

      <div hidden={talking}>
      {/* Act I — The conversation is the front door */}
      <PhotoSection id="top" photo={playPhoto} words="right" className="play-photo" first>
        <h1>Grown ups don’t fight it out in court.</h1>
        <p>Settle the kids, the money and the house together. Leave the child’s play to the children.</p>
        <button
          type="button"
          onClick={() => {
            if (started) return glide(() => setTalking(true));
            document.querySelector('#start')?.scrollIntoView();
            document.querySelector<HTMLTextAreaElement>('#start textarea')?.focus({ preventScroll: true });
          }}
          className="w-full md:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 mt-6 bg-white hover:bg-legal-100 active:scale-[0.98] text-legal-900 text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap cursor-pointer"
        >
          <span>{started ? 'Return to your conversation' : 'Talk it through'}</span>
          <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <a href="#start" className="photo-next" aria-label="Go to the free AI chat">
          <ChevronDown size={26} strokeWidth={1.75} aria-hidden="true" />
        </a>
      </PhotoSection>

      <PhotoSection id="start" photo={chatPhoto} words="left" className="chat-photo">
        <div className="intro-wrap">
          <div className="intro-content">
            <div className="intro-tag"><Sprout size={20} strokeWidth={1.7} aria-hidden="true" />For Indiana parents</div>
            <h2 className="intro-title">
              Why get divorced <span>just to keep fighting?</span>
            </h2>
            <p className="intro-subtitle">Tell the AI what’s going on. It asks the questions and helps you settle one thing at a time. Free, no account needed.</p>
            {started ? (
              <button
                type="button"
                onClick={() => glide(() => setTalking(true))}
                className="min-h-[48px] px-6 py-3 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 cursor-pointer"
              >
                Return to your conversation
              </button>
            ) : (
              <>
                <MessageBox
                  value={input}
                  onChange={setInput}
                  onSend={begin}
                  label="What’s going on?"
                  welcome
                  rows={3}
                />
                <p className="intro-notice mt-3 font-medium [text-wrap:balance]">
                  Not legal advice.
                </p>
              </>
            )}
          </div>
        </div>
        {!started && (
                <div
                  className="grid grid-cols-2 sm:flex sm:flex-wrap sm:justify-center gap-2 max-w-md sm:max-w-none mx-auto"
                  role="group" aria-label="Ways to start">
                  {SITUATIONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={picked === s.id}
                      onClick={() => {
                        if (!input.trim() || SITUATIONS.some((o) => o.starter === input)) setInput(s.starter);
                        setPicked(s.id);
                        document.querySelector<HTMLTextAreaElement>('#start textarea')?.focus();
                      }}
                      className="min-h-11 px-2 sm:px-4 text-sm font-medium text-legal-900 bg-white border border-slate-300 hover:border-legal-500 aria-pressed:border-legal-700 aria-pressed:bg-legal-50 rounded-full transition-colors cursor-pointer"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
        )}

      </PhotoSection>

      <PhotoSection id="overview" photo={walkPhoto} words="left" className="walk-photo">
        <h2>What healthy co‑parenting looks like.</h2>
        <p>You agree on Friday’s pickup before the kids have to ask. You talk about expenses directly. And your kids get to love both parents without taking sides.</p>
        <p>One of you can go first. Start with one decision.</p>
      </PhotoSection>

      <PhotoSection id="costs" photo={costPhoto} words="right" className="cost-photo">
        <Pricing />
        <a className="scene-link" href="#start">Talk it through <ArrowRight aria-hidden="true" size={18} /></a>
        <details className="cost-note">
          <summary>See what fighting it out could cost</summary>
          <Costs id="fee-comparison" />
          <p>When lawyers bill by the hour, a longer court fight can mean a bigger payday for them and a bigger bill for you.</p>
          <p>When lawyers and judges get divorced, how often do they fight over custody or child support in family court?</p>
        </details>
      </PhotoSection>

      <PhotoSection id="capabilities" photo={toolsPhoto} words="left" className="tools-photo">
        <h2>What do you need help with today?</h2>
        <div className="photo-links">
          {([
            ['assistant', 'Work through a disagreement', 'Draft a reply or compare proposals.'],
            ['files', 'Organize your records', 'Keep messages, orders and notes together.'],
            ['research', 'Research Indiana law', 'Find sources to check before you act.'],
            ['drafting', 'Prepare a motion', 'Start a draft using your case details.'],
          ] as const).map(([view, title, detail]) => (
            <button key={view} type="button" onClick={() => enter(view)}>
              <span><strong>{title}</strong><small>{detail}</small></span>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          ))}
        </div>
      </PhotoSection>

      <PhotoSection id="process" photo={stepsPhoto} words="right" className="steps-photo">
        <h2>Start with one decision.</h2>
        <ol className="photo-steps">
          <li><strong>Pick one thing to settle.</strong>Who’s picking up the kids on Friday? Start there, even if everything else is still up in the air.</li>
          <li><strong>Make a specific offer.</strong>Draft a time, a place and a backup plan. Read it over before you share anything.</li>
          <li><strong>Write down what works.</strong>If contact is safe and allowed, compare ideas together. You can also keep working on your own.</li>
        </ol>
        <a className="scene-link" href="#start">Tell us what’s going on <ArrowRight aria-hidden="true" size={18} /></a>
      </PhotoSection>

      <PhotoSection id="questions" photo={faqPhoto} words="left" className="questions-photo">
        <h2>Before you start.</h2>
        <div className="photo-links">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full min-h-[56px] py-4 md:py-5 flex items-center justify-between gap-5 text-left cursor-pointer group"
                >
                  <span className="font-serif text-base md:text-lg font-semibold text-legal-900 group-hover:text-legal-700 transition-colors">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-legal-900' : ''
                    }`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="pb-5 pr-4 md:pr-8 text-sm md:text-base text-slate-600 leading-[1.7]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <a className="scene-link" href="#start">Start a conversation <ArrowRight aria-hidden="true" size={18} /></a>
      </PhotoSection>

      {/* Quiet Footer */}
      <footer className="bg-slate-50 border-t border-slate-200 py-8 px-6 md:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-left">
          <p>Grown Ups Divorce · Indiana divorce and co-parenting</p>
          <p>Legal information and drafting workspace only — not legal advice.</p>
        </div>
      </footer>
      </div>
    </div>
  );
};

export default LandingPage;
