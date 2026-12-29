import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { ChatMessage, Situation, ViewMode } from '../types';
import { SITUATIONS } from '../constants';
import { Costs, Exit } from './FamilyStart';
import JoinDialog from './JoinDialog';
import LandingChat, { CHAT_KEY, MessageBox, storedConversation, type Conversation } from './LandingChat';
import MobileSwipeTrack from './MobileSwipeTrack';

interface LandingPageProps {
  onEnter: (initialView?: ViewMode) => void;
  onJoin: (messages: ChatMessage[], situation?: Situation) => Promise<void>;
}

const FAQS = [
  {
    q: 'Can I represent myself effectively in Indiana family court?',
    a: 'Indiana courts allow self-represented (pro se) litigants to file motions, introduce exhibits, and argue statutes directly. Judges expect pro se filings to follow the same Indiana Rules of Trial Procedure as licensed attorneys—SelfRep.AI formats your captions, numbered allegations, and research to meet that standard.',
  },
  {
    q: 'Does SelfRep.AI replace a licensed Indiana attorney?',
    a: 'No. SelfRep.AI is a legal research, case-organization, and drafting workspace—not a law firm. Many parents use it to do the heavy preparation, draft initial filings, and organize exhibits themselves, consulting limited-scope counsel only when a hearing requires courtroom representation.',
  },
  {
    q: 'Where are my case files and personal details stored?',
    a: 'Your browser stores files, drafts and profile details locally. AI requests send prompts and case information to OpenRouter and its providers. Paid web searches may also send queries to search providers.',
  },
  {
    q: 'Which Indiana authorities does the workspace reference?',
    a: 'Research and drafting workflows focus specifically on Indiana Code Title 31, the Indiana Parenting Time Guidelines, Indiana Trial Rules, and decisions from the Indiana Supreme Court and Court of Appeals.',
  },
];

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
      className={`h-full w-full bg-slate-50 font-sans text-slate-900 ${
        talking ? 'flex flex-col overflow-hidden' : 'overflow-y-auto legal-scroll'
      }`}
    >
      {/* Strict 3-Zone Top Bar (56px mobile height = 6.6% of 844px viewport) */}
      <header className="sticky top-0 z-40 bg-legal-900/95 backdrop-blur-sm text-white border-b border-legal-800">
        <div className="max-w-7xl mx-auto px-5 md:px-10 h-14 md:h-16 flex items-center justify-between gap-6 md:gap-8">
          <a
            href="#top"
            onClick={() => talking && glide(() => setTalking(false))}
            className="font-serif text-lg md:text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SelfRep.AI
          </a>

          <nav
            aria-label="Primary"
            className={`${talking ? 'hidden' : 'hidden lg:flex'} items-center gap-8 text-sm font-medium text-legal-200`}
          >
            <a
              href="#costs"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              The Cost
            </a>
            <a
              href="#overview"
              className="hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              The Problem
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

          <div className="shrink-0 flex items-center gap-4 md:gap-6">
            <Exit />
            <button
              type="button"
              onClick={() => (returning ? onEnter('dashboard') : setJoining('login'))}
              className="min-h-[40px] px-4 py-2 text-xs md:text-sm font-semibold bg-brass-600 hover:bg-brass-500 active:scale-[0.98] text-white rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {returning ? 'Open Workspace' : 'Sign in'}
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
          onJoined={async (situation) => {
            await onJoin(conversation.messages, situation);
            sessionStorage.removeItem(CHAT_KEY);
          }}
        />
      )}

      <div hidden={talking}>
      {/* Act I — The conversation is the front door */}
      <section id="top" className="max-w-7xl mx-auto px-5 md:px-10 pt-8 pb-14 md:pt-14 md:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8">
            <h1 className="rise font-serif text-[clamp(2.15rem,4vw,3.5rem)] font-bold text-legal-900 leading-[1.08] tracking-[-0.025em] [text-wrap:balance]">
              Families were never meant to be billable hours.
            </h1>
            <p style={{ '--i': 1 } as React.CSSProperties} className="rise mt-4 mb-6 text-lg md:text-xl text-slate-700 leading-relaxed max-w-[48ch]">
              Let’s settle this without a longer fight.
            </p>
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
                  rows={3}
                />
                <div
                  className="mt-3 -mx-5 px-5 md:mx-0 md:px-0 flex md:flex-wrap gap-2 overflow-x-auto md:overflow-visible snap-x scroll-px-5 [scrollbar-width:none]"
                  role="group" aria-label="Ways to start">
                  {SITUATIONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={picked === s.id}
                      onClick={() => {
                        if (!input.trim() || SITUATIONS.some((o) => o.starter === input)) setInput(s.starter);
                        setPicked(s.id);
                        document.querySelector<HTMLTextAreaElement>('#top textarea')?.focus();
                      }}
                      className="snap-start shrink-0 min-h-11 px-4 text-sm font-medium text-legal-900 bg-white border border-slate-300 hover:border-legal-500 aria-pressed:border-legal-700 aria-pressed:bg-legal-50 rounded-md transition-colors cursor-pointer"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-sm text-slate-600 max-w-[68ch]">
                  Free, with no account needed. Nothing goes to the other parent. This is AI, not a lawyer.
                  Messages go to OpenRouter and its AI providers.
                </p>
              </>
            )}
          </div>

          <aside style={{ '--i': 5 } as React.CSSProperties} className="rise lg:col-span-4 lg:pl-8 lg:border-l border-slate-300">
            <p className="font-serif text-4xl md:text-5xl font-bold text-legal-900 tabular-nums leading-tight">
              $44,000
              <br />
              $46,000
            </p>
            <p className="mt-3 text-slate-700 leading-relaxed">
              About what each parent incurred in attorney fees in{' '}
              <a
                className="underline underline-offset-4"
                href="https://public.courts.in.gov/Decisions/api/Document/Opinion?Id=pggxXuhx2vgBZjbsXxuNPk8D-lSNm1cXhJyDXZr5q-qV4goyMhWNgnU2kyNW5jcJ0#page=13"
                target="_blank"
                rel="noreferrer"
              >
                one Indiana divorce
              </a>
              . Every case is different.
            </p>
            <a
              href="#costs"
              className="mt-2 min-h-11 inline-flex items-center font-semibold text-legal-900 underline underline-offset-4"
            >
              Compare your own numbers
            </a>
            <p className="mt-6 pt-6 border-t border-slate-300 font-serif text-lg text-legal-800 leading-[1.48]">
              When lawyers and judges get divorced, how often do they fight over custody or child support in family court?
            </p>
          </aside>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-5 md:px-10 pb-14">
        <Costs />
      </div>

      {/* Act II — Structural Incentives (Distinct argument, mobile horizontal swipe track) */}
      <section id="overview" className="bg-white border-y border-slate-200 py-14 md:py-20 px-6 md:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 pb-10 md:pb-14 mb-10 md:mb-14 border-b border-slate-200">
            <div className="lg:col-span-5">
              <h2 className="font-serif text-3xl md:text-4xl font-bold text-legal-900 leading-[1.15] tracking-tight [text-wrap:balance]">
                When division pays the invoices, peace is bad for business.
              </h2>
            </div>
            <div className="lg:col-span-7 flex flex-col justify-center space-y-4 text-slate-700 leading-[1.7] text-base">
              <p>
                In almost every other profession, you get paid for solving a problem cleanly.
                Contested family court runs on inverted math: hourly retainers expand when parents
                stay locked in battle, and federal Title IV-D reimbursement formulas reward
                enforcement volume instead of restored co-parenting.
              </p>
              <p className="font-medium text-legal-900">
                Starving that system starts with refusal—refusing to outsource your voice, refusing
                to buy manufactured outrage, and arriving with black-letter law already in hand.
              </p>
            </div>
          </div>

          <MobileSwipeTrack
            label="System comparison"
            slideCount={2}
            desktopGridClass="md:grid-cols-2 md:gap-12"
          >
            <div className="w-[84vw] max-w-[340px] md:w-auto md:max-w-none shrink-0 snap-start pt-6 border-t-2 border-slate-300 bg-slate-50/70 md:bg-transparent p-5 md:p-0 rounded-b-lg md:rounded-none">
              <div className="flex items-baseline justify-between gap-4 mb-5">
                <h3 className="font-serif text-xl md:text-2xl font-bold text-slate-900">
                  The Extraction Model
                </h3>
              </div>
              <dl className="divide-y divide-slate-200">
                <div className="py-4">
                  <dt className="text-sm font-semibold text-slate-900 mb-1">
                    Escalation as Overhead
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-600 leading-relaxed">
                    Hostile letters, tactical continuances, and petty discovery fights turn routine
                    scheduling disputes into five-figure balances.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-slate-900 mb-1">
                    Title IV-D Throughput
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-600 leading-relaxed">
                    Administrative funding streams treat parents as docket metrics and collection
                    targets rather than mothers and fathers raising children.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-slate-900 mb-1">
                    Gatekept Procedure
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-600 leading-relaxed">
                    Filing rules, statutory burdens, and appellate precedents remain locked behind
                    retainers until your savings—and patience—are exhausted.
                  </dd>
                </div>
              </dl>
            </div>

            <div className="w-[84vw] max-w-[340px] md:w-auto md:max-w-none shrink-0 snap-start pt-6 border-t-2 border-legal-900 bg-legal-50/60 md:bg-transparent p-5 md:p-0 rounded-b-lg md:rounded-none">
              <div className="flex items-baseline justify-between gap-4 mb-5">
                <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900">
                  Prepared Self-Representation
                </h3>
              </div>
              <dl className="divide-y divide-slate-200">
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    Direct Statutory Grounding
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-700 leading-relaxed">
                    Check draft citations against current Indiana statutes and appellate decisions.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    De-Escalation on the Record
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-700 leading-relaxed">
                    Draft brief, child-centered settlement offers that remove oxygen from
                    manufactured conflict and document your good faith before the judge.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    Wealth Kept With Your Kids
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-700 leading-relaxed">
                    Organize exhibits, populate Indiana captions, and prepare verified filings
                    yourself—keeping college funds and household stability intact.
                  </dd>
                </div>
              </dl>
            </div>
          </MobileSwipeTrack>
        </div>
      </section>

      {/* Act III — Capabilities (Mobile horizontal swipe track -> Desktop asymmetric bento) */}
      <section id="capabilities" className="max-w-7xl mx-auto px-6 md:px-10 py-14 md:py-20">
        <div className="max-w-2xl mb-10 md:mb-14">
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-legal-900 tracking-tight [text-wrap:balance]">
            Four disciplines that take the mystery out of Indiana court.
          </h2>
        </div>

        <MobileSwipeTrack
          label="Workspace capabilities"
          slideCount={4}
          desktopGridClass="md:grid-cols-2 lg:grid-cols-12 md:gap-6"
        >
          <button
            type="button"
            onClick={() => enter('assistant')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-7 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900 mb-3">
                Conflict Resolution Center
              </h3>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed">
                Keep your kids out of courtroom crossfire. Draft brief, neutral co-parenting replies
                and structured parenting-time proposals before a dispute ever reaches a docket.
              </p>
            </div>
            <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
              <span>Open Resolution Center</span>
              <ArrowRight
                className="w-4 h-4 text-legal-600 group-hover:translate-x-1 transition-transform"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => enter('research')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-5 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900 mb-3">
                Indiana Legal Research
              </h3>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed">
                Prepare preliminary Indiana research memos or use paid GLM Legal for web search and source links.
              </p>
            </div>
            <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
              <span>Search Precedent</span>
              <ArrowRight
                className="w-4 h-4 text-legal-600 group-hover:translate-x-1 transition-transform"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => enter('drafting')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-5 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900 mb-3">
                Motion &amp; Pleading Studio
              </h3>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-xl">
                Turn your timeline and exhibits into properly captioned Indiana family law
                motions—complete with statutory authority, numbered facts, prayer for relief, and a
                pro se perjury verification block.
              </p>
            </div>
            <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
              <span>Open Motion Drafter</span>
              <ArrowRight
                className="w-4 h-4 text-legal-600 group-hover:translate-x-1 transition-transform"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => enter('files')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-7 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900 mb-3">
                Grounded Case File Repository
              </h3>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-xl">
                Upload court orders, parenting logs, and PDF exhibits once. Choose which excerpts to share with each request.
              </p>
            </div>
            <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
              <span>Manage Case Files</span>
              <ArrowRight
                className="w-4 h-4 text-legal-600 group-hover:translate-x-1 transition-transform"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </button>
        </MobileSwipeTrack>
      </section>

      {/* Act IV — Process (Mobile horizontal swipe track -> Desktop 3-column architectural band) */}
      <section id="process" className="bg-legal-900 text-white py-14 md:py-20 px-6 md:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10 md:mb-14">
            <h2 className="font-serif text-3xl md:text-4xl font-bold tracking-tight [text-wrap:balance]">
              Walk in calmer, clearer, and better prepared than the room expects.
            </h2>
          </div>

          <MobileSwipeTrack
            label="Preparation steps"
            slideCount={3}
            darkSurface
            desktopGridClass="md:grid-cols-3 md:gap-0 md:border-t md:border-legal-700"
          >
            {[
              {
                step: '01',
                title: 'Anchor the Record',
                body: 'Enter your Indiana county caption once and upload existing court orders, calendars, or PDF exhibits so every tool works from verified facts.',
              },
              {
                step: '02',
                title: 'Check the Statute',
                body: 'Run focused Indiana Code searches to confirm filing windows, modification thresholds, and recent legislative updates before taking action.',
              },
              {
                step: '03',
                title: 'Offer Peace—Or File Cleanly',
                body: 'Extend a reasonable written schedule first. If cooperation breaks down, print a numbered, court-formatted motion ready for verification.',
              },
            ].map((item, idx) => (
              <div
                key={item.step}
                className={`w-[80vw] max-w-[320px] md:w-auto md:max-w-none shrink-0 snap-start bg-legal-800/50 md:bg-transparent border border-legal-700 md:border-0 rounded-lg md:rounded-none p-6 md:p-0 md:pt-8 md:pb-4 md:pr-8 ${
                  idx > 0 ? 'md:border-l md:border-legal-800 md:pl-8' : ''
                }`}
              >
                <h3 className="font-serif text-xl font-semibold text-white mb-2.5 tracking-[0.01em]">
                  {item.title}
                </h3>
                <p className="text-sm md:text-[15px] text-legal-200 leading-[1.7] tracking-[0.01em]">
                  {item.body}
                </p>
              </div>
            ))}
          </MobileSwipeTrack>
        </div>
      </section>

      {/* Act V — Honest Answers */}
      <section id="questions" className="max-w-4xl mx-auto px-6 md:px-10 py-14 md:py-20">
        <div className="mb-10 md:mb-12">
          <h2 className="font-serif text-3xl font-bold text-legal-900 tracking-tight">
            What to know before you step inside.
          </h2>
        </div>

        <div className="border-t border-slate-200 divide-y divide-slate-200">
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
      </section>

      {/* Act VI — Distinct Closing Conviction */}
      <section className="bg-white border-t border-slate-200 py-16 md:py-20 px-6 md:px-10">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-legal-900 tracking-tight [text-wrap:balance] mb-2.5">
              Keep your children&apos;s future off someone else&apos;s invoice.
            </h2>
            <p className="text-base text-slate-600 max-w-xl leading-relaxed">
              Step out of the conflict economy. Organize your facts, master the Indiana statutes
              governing your home, and advocate for your family with clarity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => enter('dashboard')}
            className="w-full md:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-brass-600 hover:bg-brass-500 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Workspace</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-slate-50 border-t border-slate-200 py-8 px-6 md:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-left">
          <p>SelfRep.AI · Indiana Family Law Pro Se Workspace</p>
          <p>Legal information and drafting workspace only — not legal advice.</p>
        </div>
      </footer>
      </div>
    </div>
  );
};

export default LandingPage;
