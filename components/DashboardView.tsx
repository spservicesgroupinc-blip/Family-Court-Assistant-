import React from 'react';
import { ArrowRight } from 'lucide-react';
import { CaseFile, UserProfile, ViewMode } from '../types';
import {
  countWords,
  formatShortDate,
  getProfileCompleteness,
} from '../utils/legalFormatting';

interface DashboardViewProps {
  onViewChange: (view: ViewMode) => void;
  files: CaseFile[];
  profile: UserProfile;
  onInspectFile: (fileId: string) => void;
}

const DashboardView: React.FC<DashboardViewProps> = ({
  onViewChange,
  files,
  profile,
  onInspectFile,
}) => {
  const completeness = getProfileCompleteness(profile);
  const recentFiles = [...files].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 4);

  const actions: {
    id: ViewMode;
    index: string;
    title: string;
    description: string;
    meta: string;
    ctaLabel: string;
  }[] = [
    {
      id: 'drafting',
      index: '01',
      title: 'Draft a Court Motion',
      description:
        'Generate court-formatted Indiana pleadings with numbered allegations, statutory authority, and a pro se verification block.',
      meta: completeness.isComplete ? 'Caption ready' : 'Needs case profile',
      ctaLabel: 'Open Motion Drafter',
    },
    {
      id: 'research',
      index: '02',
      title: 'Deep Legal Research',
      description:
        'Search Indiana Code Title 31, appellate rulings, and recent General Assembly amendments with linked source citations.',
      meta: 'Indiana Code & Appellate',
      ctaLabel: 'Open Legal Research',
    },
    {
      id: 'assistant',
      index: '03',
      title: 'Conflict Resolution Center',
      description:
        'Draft calm BIFF communications and structured settlement proposals grounded in your uploaded case records.',
      meta: 'Mediation & BIFF scripts',
      ctaLabel: 'Open Resolution Center',
    },
    {
      id: 'files',
      index: '04',
      title: 'Case File Repository',
      description:
        'Upload PDFs, Word documents, and text logs so every motion and mediation session draws from the same factual record.',
      meta: `${files.length} ${files.length === 1 ? 'document' : 'documents'} saved`,
      ctaLabel: 'Open Case Files',
    },
  ];

  return (
    <div className="h-full overflow-y-auto legal-scroll">
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-8 md:py-10 pb-24 md:pb-12 space-y-10">
        {/* Top Case Header & Caption Readiness */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-legal-600 mb-2">
              Indiana Family Law · Pro Se Workspace
            </p>
            <h1 className="font-serif text-3xl md:text-4xl font-bold text-legal-900 tracking-tight">
              Case Overview
            </h1>
            <p className="text-sm md:text-base text-slate-600 mt-2 max-w-2xl">
              Organize your record, verify current Indiana statutes, and prepare disciplined
              filings or settlement proposals.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">Active Cause Caption</p>
              <p className="font-mono text-sm font-medium text-legal-900 tabular-nums">
                {profile.causeNumber.trim() || 'Not configured'}
                {profile.county.trim() ? ` · ${profile.county.trim()} County` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onViewChange('profile')}
              className="px-4 py-2.5 text-sm font-medium text-legal-900 bg-white border border-slate-300 hover:border-legal-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {completeness.isComplete ? 'Edit Profile' : `Complete Profile (${completeness.filledCount}/${completeness.totalRequired})`}
            </button>
          </div>
        </header>

        {/* Primary 2x2 Workspace Actions */}
        <section aria-labelledby="workspace-tools-heading">
          <div className="flex items-baseline justify-between mb-4">
            <h2
              id="workspace-tools-heading"
              className="font-serif text-xl font-bold text-legal-900"
            >
              Workspace Tools
            </h2>
            <span className="text-xs text-slate-500">Select a module to begin</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {actions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewChange(item.id)}
                className="group text-left bg-white p-6 rounded-lg border border-slate-200 hover:border-legal-400 active:scale-[0.995] transition-all duration-150 flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-4 mb-3">
                    <span className="font-mono text-xs text-brass-700 tabular-nums">
                      {item.index}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">{item.meta}</span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-legal-900 mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-legal-800">
                  <span>{item.ctaLabel}</span>
                  <ArrowRight
                    className="w-4 h-4 text-legal-500 group-hover:translate-x-1 group-hover:text-legal-900 transition-all"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Case Record Ledger (Receipt Rule alignment) */}
        <section aria-labelledby="recent-files-heading">
          <div className="flex items-baseline justify-between mb-4">
            <h2 id="recent-files-heading" className="font-serif text-xl font-bold text-legal-900">
              Recent Case Records
            </h2>
            <button
              type="button"
              onClick={() => onViewChange('files')}
              className="text-xs font-semibold text-legal-700 hover:text-legal-900 underline underline-offset-4 decoration-slate-300 cursor-pointer"
            >
              View all ({files.length})
            </button>
          </div>

          {recentFiles.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-legal-900">No case files indexed yet</p>
                <p className="text-sm text-slate-600 mt-1">
                  Upload a prior court order, parenting schedule, or PDF exhibit to ground your
                  research and motions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onViewChange('files')}
                className="px-4 py-2.5 bg-legal-900 hover:bg-legal-800 text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Upload First Document
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {recentFiles.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onInspectFile(file.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-legal-900 truncate">{file.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span>{file.type}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{countWords(file.content).toLocaleString()} words</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatShortDate(file.dateAdded)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default DashboardView;
