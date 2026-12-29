import { failure, useRequest, useSources } from './AIControls';
import { sourceList } from '../services/openRouterService';
import React, { useState, useMemo } from 'react';
import { Search, Printer, Copy, Check, ExternalLink } from 'lucide-react';
import { CaseFile } from '../types';
import { openRouterService, getSettings, LEGAL } from '../services/openRouterService';
import { RESEARCH_SUGGESTIONS } from '../constants';
import { parseInlineBold, parseLegalMarkdown } from '../utils/legalFormatting';

interface ResearchToolProps {
  onSave: (file: CaseFile) => Promise<boolean>;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const ResearchTool: React.FC<ResearchToolProps> = ({ onSave, onNotify }) => {
  const [query, setQuery] = useState('');
  const request = useRequest();
  const sources = useSources(query);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{
    query: string;
    model: string;
    receipt: string;
    text: string;
    sources: { title: string; uri: string }[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const parsedBlocks = useMemo(() => (result ? parseLegalMarkdown(result.text) : []), [result]);

  const runResearch = async (overrideQuery?: string) => {
    const activeQuery = (overrideQuery ?? query).trim();
    if (loading || sources.problem) return;
    if (!activeQuery) {
      setErrorMessage('Enter an Indiana statute, topic, or appellate question to research.');
      return;
    }

    if (overrideQuery) setQuery(overrideQuery);
    setErrorMessage(null);
    setLoading(true);
    setResult(null);

    setSaved(false);
    try {
      const data = await openRouterService.researchLegalPrecedent(
        activeQuery,
        sources.text,
        request.start(),
      );
      setResult({ query: activeQuery, receipt: sources.receipt, ...data });
    } catch (error) {
      setErrorMessage(failure(error));
    } finally {
      request.finish();
      setLoading(false);
    }
  };

  const save = async () => {
    if (!result || saved) return;
    if (
      await onSave({
        id: crypto.randomUUID(),
        name: 'Research — ' + result.query.slice(0, 70),
        type: 'Research',
        dateAdded: Date.now(),
        origin: 'ai',
        model: result.model,
        references: result.receipt,
        content: result.text + '\n\n' + sourceList(result.sources),
      })
    )
      setSaved(true);
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'Could not copy to clipboard.');
    }
  };

  const renderInline = (text: string) =>
    parseInlineBold(text).map((seg, i) =>
      seg.bold ? (
        <strong key={i} className="font-semibold text-legal-900">
          {seg.text}
        </strong>
      ) : (
        <React.Fragment key={i}>{seg.text}</React.Fragment>
      ),
    );

  return (
    <div className="h-full overflow-y-auto legal-scroll">
      <div className="max-w-5xl mx-auto px-6 md:px-10 py-8 md:py-10 pb-24 md:pb-12 flex flex-col min-h-full">
        <header className="pb-6 border-b border-slate-200 mb-6 no-print">
          <p className="text-xs font-medium text-legal-600 mb-2">
            Indiana Code Title 31 · Appellate &amp; Legislative Tracking
          </p>
          <h1 className="font-serif text-3xl font-bold text-legal-900 tracking-tight">
            Deep Legal Research
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {getSettings().model === LEGAL
              ? 'GLM Legal uses paid web search for Indiana decisions and statutory updates.'
              : 'Free Auto provides a preliminary memo without live search. Select GLM Legal in Case Profile for web sources.'}
          </p>
        </header>

        {/* Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runResearch();
          }}
          className="mb-6 no-print"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Indiana legal research query"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="e.g., IC 31-17-2.2 relocation notice deadline amendments"
                className="w-full pl-10 pr-4 py-3 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-sm md:text-base text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !!sources.problem}
              className="px-6 py-3 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Researching…' : 'Run Research'}
            </button>
          </div>
          <div className="mt-3">{sources.picker}</div>
          {getSettings().model === LEGAL && (
            <p className="text-xs text-slate-600 my-2">
              Only the query goes to web search. Omit names and identifiers. Selected excerpts add a
              separate paid analysis when citations are returned.
            </p>
          )}
          {request.controls}
          {errorMessage && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-700 animate-gentle-shake">
              {errorMessage}
            </p>
          )}
        </form>

        {/* Results Canvas */}
        <div className="flex-1 bg-white border border-slate-200 rounded-lg p-6 md:p-10">
          {loading ? (
            <div
              className="space-y-6 animate-pulse"
              aria-busy="true"
              aria-label="Loading research memorandum"
            >
              <div className="space-y-2 pb-6 border-b border-slate-100">
                <div className="h-3 w-36 bg-slate-200 rounded" />
                <div className="h-7 w-2/3 bg-slate-200 rounded" />
              </div>
              <div className="space-y-3">
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-11/12 bg-slate-100 rounded" />
                <div className="h-4 w-4/5 bg-slate-100 rounded" />
              </div>
              <div className="space-y-3 pt-4">
                <div className="h-5 w-48 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-5/6 bg-slate-100 rounded" />
              </div>
            </div>
          ) : result ? (
            <article id="print-document-sheet" className="max-w-[70ch] mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200 no-print">
                <div className="text-xs text-slate-500">
                  <p className="font-semibold">{result.query}</p>
                  {result.receipt && <p className="whitespace-pre-wrap">{result.receipt}</p>}
                  <span>{result.model} · Verify citations independently. </span>
                  <button type="button" className="underline" disabled={saved} onClick={save}>
                    {saved ? 'Saved' : 'Save memo'}
                  </button>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">
                    {result.sources.length} {result.sources.length === 1 ? 'web source' : 'web sources'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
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
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-legal-500 rounded-md transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Print Memo</span>
                  </button>
                </div>
              </div>

              <div className="font-serif text-slate-800 space-y-4 leading-[1.75] text-sm md:text-base">
                {parsedBlocks.map((block, idx) => {
                  if (block.type === 'h1') {
                    return (
                      <h2
                        key={idx}
                        className="text-2xl font-bold text-legal-900 pt-2 pb-2 border-b border-slate-200"
                      >
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'h2') {
                    return (
                      <h3 key={idx} className="text-lg font-bold text-legal-900 pt-4">
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === 'h3') {
                    return (
                      <h4 key={idx} className="font-sans text-sm font-semibold text-legal-800 pt-2">
                        {block.text}
                      </h4>
                    );
                  }
                  if (block.type === 'ul') {
                    return (
                      <ul key={idx} className="list-disc pl-5 space-y-2">
                        {block.items.map((item, i) => (
                          <li key={i}>{renderInline(item)}</li>
                        ))}
                      </ul>
                    );
                  }
                  return <p key={idx}>{renderInline(block.text)}</p>;
                })}
              </div>

              {result.sources.length > 0 && (
                <section className="mt-10 pt-6 border-t border-slate-200">
                  <h3 className="font-sans text-xs font-semibold text-slate-500 mb-3">
                    Referenced Authorities &amp; Sources
                  </h3>
                  <ul className="divide-y divide-slate-100 border-t border-slate-100">
                    {result.sources.map((source, idx) => (
                      <li key={idx}>
                        <a
                          href={source.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="py-3 flex items-center justify-between gap-4 text-sm text-legal-800 hover:text-brass-700 transition-colors"
                        >
                          <span className="truncate font-medium">{source.title}</span>
                          <ExternalLink
                            className="w-3.5 h-3.5 shrink-0 text-slate-400"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </article>
          ) : (
            <div className="max-w-2xl mx-auto py-6">
              <h2 className="font-serif text-xl font-bold text-legal-900 mb-2">
                Start with a focused Indiana statutory query
              </h2>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Review the memo before saving. Verify citations and effective dates before relying on them.
              </p>

              <p className="text-xs font-medium text-slate-500 mb-3">Common Starting Inquiries</p>
              <div className="border-t border-slate-200 divide-y divide-slate-200">
                {RESEARCH_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setQuery(suggestion)}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left text-sm text-legal-800 hover:text-brass-700 transition-colors cursor-pointer"
                  >
                    <span>{suggestion}</span>
                    <span className="font-mono text-xs text-slate-400 shrink-0">Search</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResearchTool;
