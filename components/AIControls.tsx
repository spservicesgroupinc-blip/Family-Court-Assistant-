import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCase } from './CaseContext';
import { bytes, evidence, prepare } from '../services/context';
import { getSettings, LEGAL } from '../services/openRouterService';

export function useRequest() {
  const active = useRef<AbortController | null>(null);
  const [progress, report] = useState('');
  useEffect(() => () => active.current?.abort(), []);
  const start = () => {
    active.current?.abort();
    active.current = new AbortController();
    report('Connecting…');
    return { signal: active.current.signal, report };
  };
  const finish = () => {
    active.current = null;
    report('');
  };
  const controls = progress && (
    <div role="status" className="no-print flex flex-wrap items-center gap-3 bg-legal-50 p-2 text-xs">
      {progress}
      <button type="button" className="underline" onClick={() => active.current?.abort()}>
        Cancel
      </button>
    </div>
  );
  return { start, finish, controls, progress };
}

export function useSources(query: string) {
  const { current } = useCase();
  const [ids, setIds] = useState<string[]>([]);
  const [notes, setNotes] = useState(false);
  const files = current.files.filter(evidence);
  const data = useMemo(() => prepare(current, ids, query, notes), [current, ids, query, notes]);
  const picker = (
    <div className="text-xs space-y-1 no-print">
      <details className="bg-white border border-slate-200 rounded p-3">
        <summary className="font-medium cursor-pointer">
          {getSettings().model === LEGAL ? 'GLM Legal • paid' : 'Free Auto'} · {ids.length} files ·{' '}
          {data.notes} notes
        </summary>
        <p className="my-2">
          Selected excerpts go to OpenRouter and its providers. Drafts and AI research are excluded.
        </p>
        <div className="max-h-44 overflow-auto">
          {files.map((f) => (
            <label key={f.id} className="block py-1 break-words">
              <input
                type="checkbox"
                checked={ids.includes(f.id)}
                onChange={(e) =>
                  setIds(e.target.checked ? [...ids, f.id] : ids.filter((id) => id !== f.id))
                }
              />{' '}
              {f.name}
              {f.warning && <span className="block text-amber-800">{f.warning}</span>}
            </label>
          ))}
          <label className="block py-2">
            <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Include
            confirmed notes from selected files and manual entries
          </label>
        </div>
        {data.summary.map((s) => (
          <p key={s}>{s}</p>
        ))}
        {data.text && (
          <details>
            <summary className="cursor-pointer mt-2">
              Preview excerpts · {bytes(data.text).toLocaleString()} bytes · roughly{' '}
              {Math.ceil(bytes(data.text) / 3).toLocaleString()} tokens
            </summary>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{data.text}</pre>
          </details>
        )}
      </details>
      {data.omitted > 0 && (
        <p className="text-amber-800">
          {data.omitted} sections omitted for space. Review excerpts before sending.
        </p>
      )}
      {data.problem && (
        <p role="alert" className="text-red-700">
          {data.problem}
        </p>
      )}
    </div>
  );
  return { ...data, picker };
}

export function failure(e: unknown) {
  if (e instanceof Error && e.name === 'AbortError') return 'Request cancelled.';
  if (e instanceof Error && e.name === 'TimeoutError') return 'Request timed out. Try fewer sources.';
  return e instanceof Error ? e.message : 'Request failed. Try again.';
}
