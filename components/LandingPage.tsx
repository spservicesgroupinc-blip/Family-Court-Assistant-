import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { ViewMode } from '../types';

interface LandingPageProps {
  onEnter: (initialView?: ViewMode) => void;
}

type PreviewTab = 'motion' | 'research' | 'proposal';

const FAQS = [
  {
    q: 'Can I represent myself effectively in Indiana family court?',
    a: 'Indiana courts permit self-represented (pro se) litigants to file motions, present evidence, and argue statutes directly. Judges hold pro se parties to the same Trial Rules and formatting standards as licensed counsel—SelfRep.AI structures your research, records, and captions to meet those procedural expectations.',
  },
  {
    q: 'Does SelfRep.AI replace a licensed Indiana family law attorney?',
    a: 'No. SelfRep.AI is a legal research, document organization, and drafting workspace—not a law firm. Many litigants use it to organize exhibits, research Indiana Code Title 31, and prepare first drafts before consulting limited-scope counsel for review.',
  },
  {
    q: 'Where are my case files and personal details stored?',
    a: 'Your uploaded files, case caption profile, and saved drafts remain in your local browser storage for this session. Nothing is published or shared with third-party directories.',
  },
  {
    q: 'Which Indiana legal sources does the workspace reference?',
    a: 'Research and drafting workflows focus specifically on Indiana Code Title 31, the Indiana Parenting Time Guidelines, Indiana Rules of Trial Procedure, and published decisions from the Indiana Supreme Court and Court of Appeals.',
  },
];

const LandingPage: React.FC<LandingPageProps> = ({ onEnter }) => {
  const [activePreview, setActivePreview] = useState<PreviewTab>('motion');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="h-full w-full bg-slate-50 font-sans text-slate-900 overflow-y-auto legal-scroll">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-legal-900/95 backdrop-blur-sm text-white border-b border-legal-800">
        <div className="max-w-7xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-serif text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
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
              Overview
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
              className="px-4 py-2 text-sm font-semibold bg-brass-600 hover:bg-brass-500 active:scale-[0.98] text-white rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Split Editorial Hero */}
      <section id="top" className="max-w-7xl mx-auto px-6 md:px-10 pt-14 pb-20 md:pt-20 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-legal-600 mb-5">
              Indiana Family Law · Pro Se Preparation Workspace
            </p>
            <h1 className="font-serif text-[clamp(2.35rem,4.2vw,3.75rem)] font-bold text-legal-900 leading-[1.08] tracking-[-0.025em] [text-wrap:balance] mb-6">
              Divorce the System.{' '}
              <span className="text-brass-600">Keep Your Kids.</span>
            </h1>
            <p className="text-base md:text-lg text-slate-700 leading-[1.65] max-w-[54ch] mb-4">
              Family court procedure should not require a five-figure retainer just to cite Indiana
              statutes, organize your record, and put coherent facts in front of a judge.
            </p>
            <p className="text-base text-slate-600 leading-[1.65] max-w-[54ch] mb-8">
              SelfRep.AI brings Indiana Code research, evidence indexing, settlement drafting, and
              court-formatted pro se motions into one disciplined workspace.
            </p>

            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => onEnter('dashboard')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <a
                href="#capabilities"
                className="text-sm font-medium text-legal-700 hover:text-legal-900 underline underline-offset-4 decoration-legal-300 hover:decoration-legal-700 transition-colors whitespace-nowrap"
              >
                Explore the tools
              </a>
            </div>
          </div>

          {/* Right Column: Interactive Authentic Indiana Court Document Preview */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="bg-white border border-slate-200 rounded-lg flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-slate-200 bg-legal-50/60">
                <div
                  role="tablist"
                  aria-label="Sample document previews"
                  className="flex items-center gap-1"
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
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

              <div className="p-6 md:p-8 flex-1 font-serif text-slate-800 text-sm leading-relaxed">
                {activePreview === 'motion' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-slate-200 font-mono text-xs text-slate-700">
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
                      <span>Pro Se Signature &amp; Verification Block Included</span>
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
                      <span>Grounded in Indiana General Assembly &amp; Appellate Sources</span>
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

      {/* Editorial Comparison Ledger */}
      <section id="overview" className="bg-white border-y border-slate-200 py-20 px-6 md:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-medium text-brass-700 mb-3">Why Self-Representation Matters</p>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-legal-900 tracking-tight [text-wrap:balance] mb-4">
              Built for preparation, not billable hours.
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Contested family litigation rewards delay and paperwork volume. Structured statutory
              preparation shifts leverage back to clear facts and Indiana Code compliance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
            {/* Column 1 */}
            <div className="pt-6 border-t-2 border-slate-300">
              <div className="flex items-baseline justify-between gap-4 mb-6">
                <h3 className="font-serif text-2xl font-bold text-slate-900">
                  The Traditional Retainer Model
                </h3>
                <span className="font-mono text-xs text-slate-500 shrink-0">Status Quo</span>
              </div>
              <dl className="divide-y divide-slate-200">
                <div className="py-4">
                  <dt className="text-sm font-semibold text-slate-900 mb-1">
                    The Conflict Premium
                  </dt>
                  <dd className="text-sm text-slate-600 leading-relaxed">
                    Every email, continuance, and procedural skirmish extends the billing cycle
                    while families wait months for resolution.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-slate-900 mb-1">
                    Procedural Opacity
                  </dt>
                  <dd className="text-sm text-slate-600 leading-relaxed">
                    Critical filings, Title IV-D enforcement orders, and statutory deadlines are
                    often explained only after options narrow.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-slate-900 mb-1">
                    Disconnected Case Records
                  </dt>
                  <dd className="text-sm text-slate-600 leading-relaxed">
                    Evidence sits scattered across emails and folders until a last-minute hearing
                    prep call.
                  </dd>
                </div>
              </dl>
            </div>

            {/* Column 2 */}
            <div className="pt-6 border-t-2 border-legal-900">
              <div className="flex items-baseline justify-between gap-4 mb-6">
                <h3 className="font-serif text-2xl font-bold text-legal-900">
                  The SelfRep.AI Workflow
                </h3>
                <span className="font-mono text-xs text-brass-700 shrink-0">Pro Se Discipline</span>
              </div>
              <dl className="divide-y divide-slate-200">
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    Black-Letter Indiana Statutes
                  </dt>
                  <dd className="text-sm text-slate-700 leading-relaxed">
                    Ground every motion and mediation proposal in Indiana Code Title 31, current
                    legislative updates, and appellate precedent.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    De-Escalation Before Litigation
                  </dt>
                  <dd className="text-sm text-slate-700 leading-relaxed">
                    Draft calm, documented BIFF communications and settlement offers that show the
                    Court reasonableness and child focus.
                  </dd>
                </div>
                <div className="py-4">
                  <dt className="text-sm font-semibold text-legal-900 mb-1">
                    Court-Ready Pleading Structure
                  </dt>
                  <dd className="text-sm text-slate-700 leading-relaxed">
                    Automatically populate your County, Cause Number, numbered factual allegations,
                    prayer for relief, and pro se verification block.
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Capabilities Grid */}
      <section id="capabilities" className="max-w-7xl mx-auto px-6 md:px-10 py-20">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-medium text-legal-600 mb-3">Workspace Capabilities</p>
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-legal-900 tracking-tight [text-wrap:balance]">
            Four focused tools built around an Indiana case file.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <button
            type="button"
            onClick={() => onEnter('drafting')}
            className="lg:col-span-7 text-left bg-white border border-slate-200 hover:border-legal-400 rounded-lg p-8 transition-colors group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">01</span>
                <span className="text-xs text-slate-500">Captions · Numbered Allegations · Verification</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-legal-900 mb-3">
                Motion &amp; Pleading Studio
              </h3>
              <p className="text-slate-600 leading-relaxed max-w-xl">
                Turn your case facts and uploaded exhibits into properly captioned Indiana family
                law motions—complete with statutory authority, prayer for relief, and a pro se
                verification under penalties for perjury.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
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
            className="lg:col-span-5 text-left bg-white border border-slate-200 hover:border-legal-400 rounded-lg p-8 transition-colors group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">02</span>
                <span className="text-xs text-slate-500">Indiana Code &amp; Appellate Rulings</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-legal-900 mb-3">
                Deep Statutory Research
              </h3>
              <p className="text-slate-600 leading-relaxed">
                Search Indiana Supreme Court decisions, Court of Appeals precedent, and recent
                General Assembly statutory amendments with linked web citations saved straight to
                your file.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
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
            className="lg:col-span-5 text-left bg-white border border-slate-200 hover:border-legal-400 rounded-lg p-8 transition-colors group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">03</span>
                <span className="text-xs text-slate-500">BIFF Scripts &amp; Settlements</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-legal-900 mb-3">
                Conflict Resolution Center
              </h3>
              <p className="text-slate-600 leading-relaxed">
                Resolve parenting schedules outside the courtroom. Draft concise, child-focused
                messages and formal settlement proposals grounded in your case records.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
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
            className="lg:col-span-7 text-left bg-white border border-slate-200 hover:border-legal-400 rounded-lg p-8 transition-colors group flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <span className="font-mono text-xs text-brass-700 tabular-nums">04</span>
                <span className="text-xs text-slate-500">PDF · Word (.docx) · Text Extraction</span>
              </div>
              <h3 className="font-serif text-2xl font-bold text-legal-900 mb-3">
                Case File Repository
              </h3>
              <p className="text-slate-600 leading-relaxed max-w-xl">
                Upload court orders, parenting logs, and PDF exhibits once. Extracted text feeds
                directly into your mediation sessions and drafted motions so every document stays
                consistent with your factual record.
              </p>
            </div>
            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-semibold text-legal-900">
              <span>Manage Case Files</span>
              <ArrowRight
                className="w-4 h-4 text-legal-600 group-hover:translate-x-1 transition-transform"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </button>
        </div>
      </section>

      {/* Process Section */}
      <section id="process" className="bg-legal-900 text-white py-20 px-6 md:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-medium text-brass-300 tracking-wide mb-3">Workflow</p>
            <h2 className="font-serif text-3xl md:text-4xl font-bold tracking-tight [text-wrap:balance]">
              Three deliberate steps from facts to filing.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-legal-700">
            {[
              {
                step: '01',
                title: 'Establish Your Record',
                body: 'Complete your Indiana court caption details and upload prior orders, logs, or PDF exhibits so every tool works from the same factual baseline.',
              },
              {
                step: '02',
                title: 'Verify the Statute',
                body: 'Run targeted Indiana Code and appellate precedent searches to verify current deadlines, burdens of proof, and recent legislative amendments.',
              },
              {
                step: '03',
                title: 'Resolve or File',
                body: 'Send a structured settlement proposal first—or print and review a court-formatted pro se motion ready for verification and filing.',
              },
            ].map((item, idx) => (
              <div
                key={item.step}
                className={`pt-8 pb-4 md:pr-8 ${
                  idx > 0 ? 'border-t md:border-t-0 md:border-l border-legal-800 md:pl-8 mt-8 md:mt-0' : ''
                }`}
              >
                <p className="font-mono text-sm text-brass-300 tabular-nums mb-4">{item.step}</p>
                <h3 className="font-serif text-xl font-semibold text-white mb-3 tracking-[0.01em]">
                  {item.title}
                </h3>
                <p className="text-sm text-legal-200 leading-[1.7] tracking-[0.01em]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section id="questions" className="max-w-4xl mx-auto px-6 md:px-10 py-20">
        <div className="mb-12">
          <p className="text-xs font-medium text-legal-600 mb-3">Common Questions</p>
          <h2 className="font-serif text-3xl font-bold text-legal-900 tracking-tight">
            What to know before you begin.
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
                  className="w-full py-5 flex items-center justify-between gap-6 text-left cursor-pointer group"
                >
                  <span className="font-serif text-lg font-semibold text-legal-900 group-hover:text-legal-700 transition-colors">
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
                  <div className="pb-6 pr-8 text-sm md:text-base text-slate-600 leading-[1.7]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="bg-white border-t border-slate-200 py-20 px-6 md:px-10">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <h2 className="font-serif text-3xl font-bold text-legal-900 tracking-tight mb-2">
              Prepare your case with clarity.
            </h2>
            <p className="text-slate-600">
              Start organizing evidence, researching Indiana statutes, and drafting pro se filings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onEnter('dashboard')}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-brass-600 hover:bg-brass-500 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Workspace</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-slate-50 border-t border-slate-200 py-8 px-6 md:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>SelfRep.AI · Indiana Family Law Pro Se Workspace</p>
          <p>Legal information and drafting workspace only — not legal advice.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;