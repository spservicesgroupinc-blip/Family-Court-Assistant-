import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { ViewMode } from '../types';
import MobileSwipeTrack from './MobileSwipeTrack';

interface LandingPageProps {
  onEnter: (initialView?: ViewMode) => void;
}

type PreviewTab = 'motion' | 'research' | 'proposal';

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
    q: 'Where do my case files and personal records live?',
    a: 'Your uploaded PDFs, notes, case caption profile, and saved drafts stay inside your local browser session. Nothing is listed publicly or shared with third-party data brokers.',
  },
  {
    q: 'Which Indiana authorities does the workspace reference?',
    a: 'Research and drafting workflows focus specifically on Indiana Code Title 31, the Indiana Parenting Time Guidelines, Indiana Trial Rules, and decisions from the Indiana Supreme Court and Court of Appeals.',
  },
];

const LandingPage: React.FC<LandingPageProps> = ({ onEnter }) => {
  const [activePreview, setActivePreview] = useState<PreviewTab>('motion');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="h-full w-full bg-slate-50 font-sans text-slate-900 overflow-y-auto legal-scroll">
      {/* Strict 3-Zone Top Bar (56px mobile height = 6.6% of 844px viewport) */}
      <header className="sticky top-0 z-40 bg-legal-900/95 backdrop-blur-sm text-white border-b border-legal-800">
        <div className="max-w-7xl mx-auto px-5 md:px-10 h-14 md:h-16 flex items-center justify-between gap-6 md:gap-8">
          <a
            href="#top"
            className="font-serif text-lg md:text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SelfRep.AI
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-legal-200"
          >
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

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onEnter('dashboard')}
              className="min-h-[40px] px-4 py-2 text-xs md:text-sm font-semibold bg-brass-600 hover:bg-brass-500 active:scale-[0.98] text-white rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Act I — Mobile-First Editorial Hero */}
      <section
        id="top"
        className="max-w-7xl mx-auto px-6 md:px-10 pt-10 pb-14 md:pt-20 md:pb-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-brass-700 mb-3.5">
              Indiana Family Law · Pro Se Workspace
            </p>
            <h1 className="font-serif text-[clamp(2.15rem,4vw,3.5rem)] font-bold text-legal-900 leading-[1.08] tracking-[-0.025em] [text-wrap:balance] mb-5">
              Families were never meant to be{' '}
              <span className="text-brass-600">billable hours.</span>
            </h1>
            <p className="font-serif text-lg md:text-[21px] text-legal-800 leading-[1.48] max-w-[44ch] mb-4">
              The home is where civilization begins—yet a billion-dollar litigation industry has
              learned how to profit from tearing it apart.
            </p>
            <p className="text-base text-slate-600 leading-[1.65] max-w-[52ch] mb-7">
              SelfRep.AI equips Indiana parents with direct Indiana Code research, indexed case
              evidence, calm settlement offers, and court-ready pro se motions—so you protect your
              children instead of funding endless conflict.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-6">
              <button
                type="button"
                onClick={() => onEnter('dashboard')}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <a
                href="#overview"
                className="min-h-[44px] inline-flex items-center justify-center sm:justify-start text-sm font-medium text-legal-700 hover:text-legal-900 underline underline-offset-4 decoration-legal-300 hover:decoration-legal-700 transition-colors whitespace-nowrap"
              >
                See how the incentives work
              </a>
            </div>
          </div>

          {/* Interactive Authentic Indiana Court Document Sheet */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 md:px-5 py-2 border-b border-slate-200 bg-legal-50/60">
                <div
                  role="tablist"
                  aria-label="Sample document previews"
                  className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none]"
                >
                  {(
                    [
                      { id: 'motion', label: 'Motion Draft' },
                      { id: 'research', label: 'Statute Memo' },
                      { id: 'proposal', label: 'Settlement' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activePreview === tab.id}
                      onClick={() => setActivePreview(tab.id)}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activePreview === tab.id
                          ? 'bg-white text-legal-900 border border-slate-200'
                          : 'text-slate-600 hover:text-legal-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="hidden sm:inline font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                  IC Title 31
                </span>
              </div>

              <div className="p-5 md:p-8 flex-1 font-serif text-slate-800 text-sm leading-relaxed">
                {activePreview === 'motion' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-4 border-b border-slate-200 font-mono text-xs text-slate-700">
                      <div className="space-y-0.5">
                        <p>STATE OF INDIANA</p>
                        <p>COUNTY OF MARION</p>
                      </div>
                      <div className="sm:text-right space-y-0.5">
                        <p>IN THE MARION SUPERIOR COURT</p>
                        <p className="tabular-nums text-legal-800 font-medium">
                          CAUSE NO. 49D01-2501-DC-004182
                        </p>
                      </div>
                    </div>

                    <div className="text-center pt-1">
                      <p className="font-semibold tracking-wide text-legal-900 text-xs uppercase">
                        Verified Motion to Modify Parenting Time
                      </p>
                    </div>

                    <p className="text-slate-700">
                      Comes now Petitioner, self-represented, and respectfully moves the Court
                      pursuant to{' '}
                      <span className="font-mono text-xs text-legal-800">IC 31-17-4-2</span> for an
                      Order modifying the existing parenting time schedule, and in support thereof
                      states:
                    </p>

                    <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                      <li>
                        Modification serves the best interests of the minor child and restores
                        consistent weekday school-night stability.
                      </li>
                      <li>
                        Petitioner has documented all scheduled exchanges and written notice
                        attempts in Exhibit A attached hereto.
                      </li>
                    </ol>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between font-sans text-xs text-slate-500">
                      <span>Pro Se Verification Block Included</span>
                      <span className="font-mono tabular-nums">Page 1 of 3</span>
                    </div>
                  </div>
                )}

                {activePreview === 'research' && (
                  <div className="space-y-4">
                    <div className="pb-4 border-b border-slate-200 flex items-baseline justify-between gap-4">
                      <div>
                        <p className="font-sans text-xs font-medium text-brass-700 mb-1">
                          Indiana Statutory &amp; Case Law Memorandum
                        </p>
                        <h2 className="font-serif text-base font-bold text-legal-900">
                          Relocation Notice Requirements Under IC 31-17-2.2
                        </h2>
                      </div>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        2025 Review
                      </span>
                    </div>

                    <div>
                      <p className="font-sans text-xs font-semibold text-legal-900 mb-1">
                        Governing Rule
                      </p>
                      <p className="text-slate-700">
                        A relocating individual must file notice with the court and serve all
                        nonrelocating individuals not later than{' '}
                        <span className="font-semibold text-legal-900">30 days</span> before the
                        intended move unless a statutory exemption applies under{' '}
                        <span className="font-mono text-xs text-legal-800">IC 31-17-2.2-1(b)</span>.
                      </p>
                    </div>

                    <div>
                      <p className="font-sans text-xs font-semibold text-legal-900 mb-1">
                        Burden of Proof Analysis
                      </p>
                      <p className="text-slate-700">
                        Once a timely response is filed within 20 days, the relocating parent bears
                        the initial burden of showing the proposed move is made in good faith and
                        for a legitimate reason before the burden shifts on best interests.
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between font-sans text-xs text-slate-500">
                      <span>Indiana General Assembly &amp; Appellate Sources</span>
                      <span className="font-mono tabular-nums">4 citations</span>
                    </div>
                  </div>
                )}

                {activePreview === 'proposal' && (
                  <div className="space-y-4">
                    <div className="pb-4 border-b border-slate-200 flex items-baseline justify-between gap-4">
                      <div>
                        <p className="font-sans text-xs font-medium text-legal-600 mb-1">
                          BIFF Co-Parenting &amp; Settlement Proposal
                        </p>
                        <h2 className="font-serif text-base font-bold text-legal-900">
                          Proposed Holiday &amp; Make-Up Schedule
                        </h2>
                      </div>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        IPTG Sec. II
                      </span>
                    </div>

                    <p className="text-slate-700">
                      To avoid a contested hearing and keep the children&apos;s school routine
                      predictable, I propose the following schedule consistent with the Indiana
                      Parenting Time Guidelines:
                    </p>

                    <div className="border-t border-b border-slate-200 divide-y divide-slate-100 font-sans text-xs">
                      <div className="py-2.5 flex justify-between gap-4">
                        <span className="font-medium text-slate-900">Winter Break Segment 1</span>
                        <span className="font-mono text-slate-600 tabular-nums">Dec 20 – Dec 26</span>
                      </div>
                      <div className="py-2.5 flex justify-between gap-4">
                        <span className="font-medium text-slate-900">Exchange Location</span>
                        <span className="text-slate-600">Curbside at School / Neutral Lot</span>
                      </div>
                      <div className="py-2.5 flex justify-between gap-4">
                        <span className="font-medium text-slate-900">Response Window</span>
                        <span className="font-mono text-slate-600 tabular-nums">48 Hours Written</span>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between font-sans text-xs text-slate-500">
                      <span>Saved directly to Case Files for court exhibit log</span>
                      <span className="font-mono">BIFF Tone</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Act II — Structural Incentives (Distinct argument, mobile horizontal swipe track) */}
      <section id="overview" className="bg-white border-y border-slate-200 py-14 md:py-20 px-6 md:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 pb-10 md:pb-14 mb-10 md:mb-14 border-b border-slate-200">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-brass-700 mb-3">The Broken Incentive</p>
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
                <span className="font-mono text-xs text-slate-500 shrink-0">Built to Drag Out</span>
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
                <span className="font-mono text-xs text-brass-700 shrink-0">Built to Resolve</span>
              </div>
              <dl className="divide-y divide-slate-200">
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    Direct Statutory Grounding
                  </dt>
                  <dd className="text-sm md:text-[15px] text-slate-700 leading-relaxed">
                    Anchor every request in Indiana Code Title 31 and recent appellate rulings so
                    the courtroom stays focused on law rather than theater.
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
          <p className="text-xs font-medium text-legal-600 mb-3">Inside the Workspace</p>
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
            onClick={() => onEnter('drafting')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-7 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">01</span>
                <span className="text-xs text-slate-500">Captions · Allegations · Verification</span>
              </div>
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
            onClick={() => onEnter('research')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-5 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">02</span>
                <span className="text-xs text-slate-500">Indiana Code &amp; Appellate</span>
              </div>
              <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900 mb-3">
                Live Statutory Research
              </h3>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed">
                Verify Indiana Supreme Court rulings, Court of Appeals precedent, and recent General
                Assembly amendments—saved straight to your case file with linked authorities.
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
            onClick={() => onEnter('assistant')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-5 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">03</span>
                <span className="text-xs text-slate-500">BIFF Scripts &amp; Mediation</span>
              </div>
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
            onClick={() => onEnter('files')}
            className="w-[82vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start lg:col-span-7 text-left bg-white border border-slate-200 hover:border-legal-400 active:scale-[0.99] rounded-lg p-6 md:p-8 transition-all group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">04</span>
                <span className="text-xs text-slate-500">PDF · Word (.docx) · Logs</span>
              </div>
              <h3 className="font-serif text-xl md:text-2xl font-bold text-legal-900 mb-3">
                Grounded Case File Repository
              </h3>
              <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-xl">
                Upload prior orders, school records, and exchange logs once. Extracted text feeds
                directly into your mediation sessions and drafted motions so your entire record
                stays consistent.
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
            <p className="text-xs font-medium text-brass-300 tracking-wide mb-3">
              From Overwhelmed to Prepared
            </p>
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
                <p className="font-mono text-sm text-brass-300 tabular-nums mb-3 md:mb-4">
                  {item.step}
                </p>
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
          <p className="text-xs font-medium text-legal-600 mb-3">Plain Answers</p>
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
            onClick={() => onEnter('dashboard')}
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
  );
};

export default LandingPage;