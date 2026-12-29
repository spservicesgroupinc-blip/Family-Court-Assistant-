import { failure, useRequest, useSources } from './AIControls';
import { getSettings, LEGAL, sourceList } from '../services/openRouterService';
import React, { useState } from 'react';
import { Printer, Copy, Check } from 'lucide-react';
import { CaseFile, UserProfile, ViewMode } from '../types';
import { openRouterService } from '../services/openRouterService';
import { INDIANA_MOTION_PRESETS } from '../constants';
import {
  buildIndianaCaption,
  getProfileCompleteness,
  validateMotionDraftInput,
} from '../utils/legalFormatting';

interface MotionDrafterProps {
  files: CaseFile[];
  profile: UserProfile;
  onSave: (file: CaseFile) => Promise<boolean>;
  onNavigate: (view: ViewMode) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const MotionDrafter: React.FC<MotionDrafterProps> = ({ files, profile, onSave, onNavigate, onNotify }) => {
  const [topic, setTopic] = useState('');
  const [instructions, setInstructions] = useState('');
  const [hint, setHint] = useState('');
  const [search, setSearch] = useState('');
  const [relief, setRelief] = useState('');
  const [review, setReview] = useState('');
  const [saved, setSaved] = useState('');
  const [metadata, setMetadata] = useState({ model: '', sources: '', context: '', topic: '' });
  const request = useRequest();
  const sources = useSources(topic + ' ' + instructions + ' ' + relief);
  const [draft, setDraft] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [topicError, setTopicError] = useState<string | null>(null);
  const [instructionsError, setInstructionsError] = useState<string | null>(null);

  const completeness = getProfileCompleteness(profile);
  const caption = buildIndianaCaption(profile);

  const applyPreset = (presetTopic: string, hint: string) => {
    setTopic(presetTopic);
    setTopicError(null);
    setHint(hint);
  };

  const handleDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateMotionDraftInput(topic, instructions);
    setTopicError(validation.topicError);
    setInstructionsError(validation.instructionsError);
    if (!validation.isValid) return;

    if (loading || request.progress || sources.problem) return;
    if (!relief.trim()) {
      setInstructionsError('What specific order do you want the judge to issue?');
      return;
    }
    if (draft && !saved && !window.confirm('Replace the unsaved draft?')) return;
    setDraft(null);
    setReview('');
    setSaved('');
    setLoading(true);
    setActiveTab('preview');
    try {
      const result = await openRouterService.draftMotion(
        topic,
        sources.text,
        instructions + '\nRequested order: ' + relief,
        profile,
        search.trim(),
        request.start(),
      );
      setDraft(result.text);
      setMetadata({
        topic,
        model: result.model,
        sources: [
          sourceList(result.sources) || 'No linked authorities. Check legal references independently.',
          sources.receipt,
        ]
          .filter(Boolean)
          .join('\n'),
        context: JSON.stringify({ profile, topic, instructions, relief }) + '\n' + sources.text,
      });
    } catch (error) {
      setActiveTab('edit');
      onNotify('error', failure(error));
    } finally {
      request.finish();
      setLoading(false);
    }
  };

  const check = async () => {
    if (!draft?.trim()) return;
    try {
      const result = await openRouterService.review(
        draft,
        metadata.context + '\n' + metadata.sources,
        request.start(),
      );
      setReview(result.model + '\n' + result.text);
    } catch (e) {
      onNotify('error', failure(e));
    } finally {
      request.finish();
    }
  };

  const save = async (approved: boolean) => {
    if (!draft?.trim()) return;
    if (
      await onSave({
        id: crypto.randomUUID(),
        name: (approved ? 'Reviewed — ' : 'Draft — ') + metadata.topic,
        content: draft,
        type: 'Motion',
        origin: 'ai',
        model: metadata.model,
        reviewed: approved,
        dateAdded: Date.now(),
        references: metadata.sources,
      })
    )
      setSaved(approved ? 'Reviewed copy saved' : 'Draft saved');
  };

  const handleCopy = async () => {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'Could not copy to clipboard.');
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-full pb-[60px] md:pb-0">
      {/* Mobile Segmented Switcher */}
      <div className="md:hidden flex border-b border-slate-200 bg-white px-4 pt-2 gap-4 shrink-0 no-print">
        <button
          type="button"
          onClick={() => setActiveTab('edit')}
          className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'edit' ? 'text-legal-900 border-legal-900' : 'text-slate-500 border-transparent'
          }`}
        >
          Drafting Controls
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('preview')}
          className={`flex-1 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'preview'
              ? 'text-legal-900 border-legal-900'
              : 'text-slate-500 border-transparent'
          }`}
        >
          Pleading Sheet
        </button>
      </div>

      {/* Left Column: Structured Drafting Controls */}
      <div
        className={`w-full md:w-[400px] lg:w-[430px] shrink-0 border-r border-slate-200 bg-white overflow-y-auto legal-scroll p-6 no-print ${
          activeTab === 'edit' ? 'block' : 'hidden md:block'
        }`}
      >
        <header className="pb-5 mb-6 border-b border-slate-200">
          <p className="text-xs font-medium text-legal-600 mb-1.5">
            Pro Se Pleading Studio · Indiana Trial Rules
          </p>
          <h1 className="font-serif text-2xl font-bold text-legal-900">Draft Motion</h1>
        </header>

        {!completeness.isComplete && (
          <div className="mb-6 p-4 bg-brass-50 border border-brass-200 rounded-md flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-brass-900">Case caption incomplete</p>
              <p className="text-xs text-brass-800 mt-0.5 leading-relaxed">
                Missing: {completeness.missingFields.join(', ')}. Bracketed placeholders will be used until
                completed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-xs font-semibold text-legal-900 underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Fill now
            </button>
          </div>
        )}

        <form onSubmit={handleDraft} className="space-y-6" noValidate>
          {/* Quick Indiana Presets */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Common Indiana Motions</p>
            <div className="grid grid-cols-2 gap-2">
              {INDIANA_MOTION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset.topic, preset.promptHint)}
                  className={`px-3 py-2 text-left text-xs font-medium rounded-md border transition-colors whitespace-nowrap truncate cursor-pointer ${
                    topic === preset.topic
                      ? 'bg-legal-50 border-legal-500 text-legal-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Motion Title */}
          <div>
            <label htmlFor="motion-topic" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Motion Title
            </label>
            <input
              id="motion-topic"
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (topicError) setTopicError(null);
              }}
              placeholder="e.g., Verified Motion to Modify Parenting Time"
              className={`w-full px-3.5 py-2.5 bg-white border rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors ${
                topicError
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-slate-300 focus:border-legal-600'
              }`}
            />
            {topicError && (
              <p role="alert" className="mt-1.5 text-xs text-red-700 animate-gentle-shake">
                {topicError}
              </p>
            )}
          </div>

          {/* Factual Background */}
          <div>
            <label htmlFor="motion-facts" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Facts and supporting evidence
            </label>
            <textarea
              id="motion-facts"
              rows={6}
              value={instructions}
              onChange={(e) => {
                setInstructions(e.target.value);
                if (instructionsError) setInstructionsError(null);
              }}
              placeholder={hint || 'Summarize key dates, existing orders, events and evidence.'}
              className={`w-full px-3.5 py-2.5 bg-white border rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none leading-relaxed transition-colors ${
                instructionsError
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-slate-300 focus:border-legal-600'
              }`}
            />
            {instructionsError && (
              <p role="alert" className="mt-1.5 text-xs text-red-700 animate-gentle-shake">
                {instructionsError}
              </p>
            )}
          </div>

          <label className="block text-sm font-medium">
            What order are you asking for?
            <textarea
              className="mt-2 w-full border rounded p-2"
              value={relief}
              onChange={(e) => {
                setRelief(e.target.value);
                setInstructionsError(null);
              }}
            />
          </label>
          {sources.picker}
          <p className="text-xs text-slate-600">
            Your case profile is included for the caption. Identify the current order, dates and supporting
            evidence above.
          </p>
          {getSettings().model === LEGAL && (
            <label className="block text-sm">
              Optional paid web research before drafting
              <input
                className="mt-2 w-full border rounded p-2"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Public legal question only. Omit names."
              />
            </label>
          )}
          {!search.trim() && (
            <p className="text-xs">Without live research, legal citations are left for verification.</p>
          )}
          <button
            type="submit"
            disabled={loading || !!sources.problem || !!request.progress}
            className="w-full py-3 px-4 bg-brass-600 hover:bg-brass-500 active:scale-[0.99] disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-all duration-150 cursor-pointer"
          >
            {loading ? 'Drafting Pleading…' : 'Generate Motion Draft'}
          </button>
        </form>
      </div>

      {/* Right Column: Authentic Pleading Paper Preview */}
      <div
        className={`flex-1 bg-slate-100/80 overflow-y-auto legal-scroll p-6 md:p-10 ${
          activeTab === 'preview' ? 'block' : 'hidden md:block'
        }`}
      >
        {request.controls}
        {loading ? (
          <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-md p-8 md:p-12 space-y-6 animate-pulse">
            <div className="grid grid-cols-2 gap-6 pb-6 border-b border-slate-200">
              <div className="space-y-2">
                <div className="h-3 w-32 bg-slate-200 rounded" />
                <div className="h-3 w-40 bg-slate-200 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-44 bg-slate-200 rounded ml-auto" />
                <div className="h-3 w-36 bg-slate-200 rounded ml-auto" />
              </div>
            </div>
            <div className="h-5 w-1/2 bg-slate-200 rounded mx-auto" />
            <div className="space-y-3 pt-4">
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-4 w-11/12 bg-slate-100 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
              <div className="h-4 w-4/5 bg-slate-100 rounded" />
            </div>
          </div>
        ) : draft !== null ? (
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center justify-between gap-4 mb-4 no-print">
              <p className="text-xs text-slate-600">
                {metadata.model} · {saved || 'Unsaved'} · Verify facts and citations
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-legal-500 rounded-md transition-colors cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-legal-900 hover:bg-legal-800 rounded-md transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Print</span>
                </button>
              </div>
            </div>

            <div className="no-print text-sm mb-4 space-y-2">
              <p className="font-medium">{metadata.topic}</p>
              <div className="flex gap-3 flex-wrap">
                <button disabled={!!request.progress} className="underline" onClick={check}>
                  Check draft with AI
                </button>
                <button
                  disabled={!!saved || !draft.trim()}
                  className="underline"
                  onClick={() => save(false)}
                >
                  Save draft
                </button>
                <button
                  disabled={saved === 'Reviewed copy saved' || !draft.trim()}
                  className="underline"
                  onClick={() => save(true)}
                >
                  I reviewed this • Save reviewed copy
                </button>
              </div>
              <p className="whitespace-pre-wrap break-words text-xs">
                {metadata.sources || 'No linked authorities. Check legal references independently.'}
              </p>
              {review && <div className="p-3 bg-white whitespace-pre-wrap">{review}</div>}
              <details>
                <summary className="cursor-pointer">Edit motion</summary>
                <textarea
                  rows={12}
                  disabled={!!request.progress}
                  className="w-full p-3"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setReview('');
                    setSaved('');
                  }}
                />
              </details>
            </div>
            <article
              id="print-document-sheet"
              className="bg-white border border-slate-200 rounded-md p-8 md:p-14 font-serif text-slate-900 text-sm md:text-base leading-[1.8] whitespace-pre-wrap min-h-[720px]"
            >
              {draft}
            </article>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-md p-8 md:p-14 min-h-[620px] flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 mb-6">
                Live Caption Blueprint (populated from Case Profile)
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-slate-200 font-mono text-xs text-slate-700">
                <div className="space-y-1">
                  <p>{caption.stateLine}</p>
                  <p>{caption.countyLine}</p>
                </div>
                <div className="sm:text-right space-y-1">
                  <p>{caption.courtLine}</p>
                  <p className="tabular-nums font-medium text-legal-900">{caption.causeNumberLine}</p>
                </div>
              </div>

              <div className="py-6 border-b border-slate-200 font-serif text-sm text-slate-700 space-y-1">
                <p className="text-xs font-mono text-slate-500 mb-2">IN RE THE MARRIAGE / PATERNITY OF:</p>
                <p>{caption.petitionerLine}</p>
                <p className="text-xs font-mono text-slate-400 py-0.5">AND</p>
                <p>{caption.respondentLine}</p>
                {caption.childrenLine && (
                  <p className="pt-2 text-xs text-slate-500">{caption.childrenLine}</p>
                )}
              </div>

              <div className="pt-10 text-center max-w-md mx-auto">
                <p className="font-serif text-lg font-semibold text-legal-900 mb-2">
                  {topic.trim() || 'Your drafted motion will appear here'}
                </p>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Choose a motion template or enter your title and factual summary on the left to prepare a
                  draft for your review.
                </p>
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>Pro Se Signature &amp; Verification Block</span>
              <span>Indiana Trial Rule Format</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MotionDrafter;
