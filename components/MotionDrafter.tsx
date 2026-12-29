import React, { useState } from 'react';
import { Printer, Copy, Check } from 'lucide-react';
import { CaseFile, UserProfile, ViewMode } from '../types';
import { geminiService } from '../services/geminiService';
import { INDIANA_MOTION_PRESETS } from '../constants';
import {
  buildIndianaCaption,
  getProfileCompleteness,
  validateMotionDraftInput,
} from '../utils/legalFormatting';

interface MotionDrafterProps {
  files: CaseFile[];
  profile: UserProfile;
  onSave: (file: CaseFile) => void;
  onNavigate: (view: ViewMode) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const MotionDrafter: React.FC<MotionDrafterProps> = ({
  files,
  profile,
  onSave,
  onNavigate,
  onNotify,
}) => {
  const [topic, setTopic] = useState('');
  const [instructions, setInstructions] = useState('');
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>(() =>
    files.map((f) => f.id)
  );
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [topicError, setTopicError] = useState<string | null>(null);
  const [instructionsError, setInstructionsError] = useState<string | null>(null);

  const completeness = getProfileCompleteness(profile);
  const caption = buildIndianaCaption(profile);

  const toggleFileSelection = (id: string) => {
    setSelectedFileIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applyPreset = (presetTopic: string, hint: string) => {
    setTopic(presetTopic);
    setTopicError(null);
    if (!instructions.trim()) {
      setInstructions(hint);
      setInstructionsError(null);
    }
  };

  const handleDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateMotionDraftInput(topic, instructions);
    setTopicError(validation.topicError);
    setInstructionsError(validation.instructionsError);
    if (!validation.isValid) return;

    const contextFiles = files.filter((f) => selectedFileIds.includes(f.id));
    setLoading(true);
    setActiveTab('preview');

    try {
      const result = await geminiService.draftMotion(
        topic.trim(),
        contextFiles,
        instructions.trim(),
        profile
      );
      setDraft(result);

      const newFile: CaseFile = {
        id: Date.now().toString(),
        name: `Draft — ${topic.trim()}`,
        type: 'Motion',
        content: result,
        dateAdded: Date.now(),
      };
      onSave(newFile);
      onNotify('success', 'Motion draft generated and saved to Case Files.');
    } catch {
      onNotify('error', 'Motion generation failed. Please review your connection and try again.');
    } finally {
      setLoading(false);
    }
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
            activeTab === 'edit'
              ? 'text-legal-900 border-legal-900'
              : 'text-slate-500 border-transparent'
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
                Missing: {completeness.missingFields.join(', ')}. Bracketed placeholders will be
                used until completed.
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
            <label
              htmlFor="motion-topic"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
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
            <label
              htmlFor="motion-facts"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Facts &amp; Requested Relief
            </label>
            <textarea
              id="motion-facts"
              rows={6}
              value={instructions}
              onChange={(e) => {
                setInstructions(e.target.value);
                if (instructionsError) setInstructionsError(null);
              }}
              placeholder="Summarize key dates, relevant court orders, factual changes, and the exact order you want the Court to enter…"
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

          {/* Selectable Case Context */}
          <div>
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700">Grounded Case Files</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {selectedFileIds.filter((id) => files.some((f) => f.id === id)).length} of{' '}
                {files.length} selected
              </span>
            </div>
            {files.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No case files uploaded yet. You can still draft using the facts entered above.
              </p>
            ) : (
              <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-40 overflow-y-auto legal-scroll">
                {files.map((file) => {
                  const checked = selectedFileIds.includes(file.id);
                  return (
                    <label
                      key={file.id}
                      className="px-3 py-2.5 flex items-center gap-3 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFileSelection(file.id)}
                        className="w-4 h-4 rounded border-slate-300 accent-legal-900 focus:ring-brass-600"
                      />
                      <span className="truncate flex-1 font-medium text-slate-800">{file.name}</span>
                      <span className="text-slate-400 shrink-0">{file.type}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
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
        ) : draft ? (
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center justify-between gap-4 mb-4 no-print">
              <p className="text-xs text-slate-600">
                Draft automatically saved to Case Files · Verify citations before filing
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
                  <p className="tabular-nums font-medium text-legal-900">
                    {caption.causeNumberLine}
                  </p>
                </div>
              </div>

              <div className="py-6 border-b border-slate-200 font-serif text-sm text-slate-700 space-y-1">
                <p className="text-xs font-mono text-slate-500 mb-2">
                  IN RE THE MARRIAGE / PATERNITY OF:
                </p>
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
                  Choose a motion template or enter your title and factual summary on the left to
                  generate a numbered, statute-backed Indiana pro se pleading.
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
