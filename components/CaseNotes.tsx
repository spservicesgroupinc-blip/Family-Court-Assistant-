import React, { useState } from 'react';
import { useCase } from './CaseContext';
import { evidence, pages, prepare } from '../services/context';
import { openRouterService } from '../services/openRouterService';
import { useRequest, failure } from './AIControls';
import type { CaseNote } from '../types';

export default function CaseNotes({ inspect }: { inspect: (id: string) => void }) {
  const { current, update } = useCase();
  const [kind, setKind] = useState('Event');
  const [date, setDate] = useState('');
  const [source, setSource] = useState('');
  const [page, setPage] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const request = useRequest();
  const file = current.files.find((f) => f.id === source && evidence(f));
  const sections = React.useMemo(() => (file ? pages(file) : []), [file]);
  const noteContext = React.useMemo(
    () => (file ? prepare(current, [file.id], text, false) : null),
    [file, current, text],
  );
  const notes = [...current.notes].sort((a, b) => (a.date || 'z').localeCompare(b.date || 'z'));
  const add = async () => {
    if (!text.trim()) return;
    if (file && page && !sections.some((p) => p.page === Number(page))) {
      setStatus('Check the source page.');
      return;
    }
    const note: CaseNote = {
      id: crypto.randomUUID(),
      kind,
      text: text.trim(),
      date,
      source: file?.id,
      page: file && page ? Number(page) : undefined,
      confirmed: true,
    };
    if (await update({ notes: [...notes, note] })) {
      setText('');
      setStatus('Entry added.');
    }
  };
  const suggest = async () => {
    if (!file || !noteContext || noteContext.problem) return;
    setStatus('');
    try {
      const reply = await openRouterService.notes(noteContext.text, request.start());
      const entries = JSON.parse(reply.text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, ''));
      if (!Array.isArray(entries)) throw new Error('Invalid format. No entries added.');
      const pending: CaseNote[] = [];
      for (const item of entries.slice(0, 12)) {
        const original = sections.find((p) => p.page === Number(item?.page));
        if (
          !original ||
          typeof item.quote !== 'string' ||
          !item.quote.trim() ||
          !original.text.includes(item.quote) ||
          typeof item.text !== 'string' ||
          !item.text.trim() ||
          [...notes, ...pending].some((n) => n.source === file.id && n.quote === item.quote)
        )
          continue;
        pending.push({
          id: crypto.randomUUID(),
          kind: ['Event', 'Order', 'Allegation', 'Conflict', 'Missing information'].includes(item.kind)
            ? item.kind
            : 'Event',
          text: item.text,
          date: typeof item.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.date) ? item.date : '',
          source: file.id,
          page: original.page,
          quote: item.quote,
          confirmed: false,
        });
      }
      if (pending.length && !(await update({ notes: [...notes, ...pending] }))) return;
      setStatus(
        reply.model +
          ' • ' +
          pending.length +
          ' new entries with matching quotes. Confirm each summary before use.',
      );
    } catch (e) {
      setStatus(
        e instanceof SyntaxError ? 'The model did not return readable entries. Nothing added.' : failure(e),
      );
    } finally {
      request.finish();
    }
  };
  return (
    <details className="mb-5 border bg-white border-slate-200 rounded-lg p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        Case notes &amp; timeline · {notes.length} entries · {notes.filter((n) => !n.confirmed).length}{' '}
        pending
      </summary>
      <p className="text-xs my-3">
        Manual entries represent your account. AI suggestions require a matching quote and your
        confirmation. Deleting a source removes its linked notes.
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Source"
          className="border p-2 max-w-full"
          value={file?.id || ''}
          onChange={(e) => {
            setSource(e.target.value);
            setPage('');
          }}
        >
          <option value="">My account</option>
          {current.files.filter(evidence).map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Note type"
          className="border p-2"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {[
            'Event',
            'Current order',
            'Prior order',
            'Hearing',
            'Disputed claim',
            'Opposing account',
            'Objective',
            'Missing evidence',
            'Pending motion',
            'Parenting arrangement',
            'Conflict',
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <input
          aria-label="Date"
          className="border p-2"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        {file && (
          <input
            className="border p-2 w-24"
            type="number"
            min="1"
            placeholder="Page"
            value={page}
            onChange={(e) => setPage(e.target.value)}
          />
        )}
      </div>
      <textarea
        className="w-full p-2 border mt-2"
        placeholder="Describe the event, order or claim"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex gap-4 flex-wrap my-2">
        <button className="underline" disabled={!text.trim()} onClick={add}>
          Add my entry
        </button>
        {file && (
          <button
            className="underline"
            disabled={!!request.progress || !!noteContext?.problem}
            onClick={suggest}
          >
            Suggest notes from this file via OpenRouter
          </button>
        )}
      </div>
      {file && (
        <p className="text-xs">
          {noteContext?.problem || noteContext?.summary[0]} · Only included sections are sent. Use note text
          to prioritize sections.
        </p>
      )}
      {request.controls}
      <p role="status" className="text-xs">
        {status}
      </p>
      {notes.map((n) => (
        <div key={n.id} className="border-t py-3 my-2 break-words">
          <strong>
            {n.date} {n.kind}
          </strong>{' '}
          · {n.confirmed ? 'Confirmed by you' : 'Pending review'}
          <p>{n.text}</p>
          {n.quote && <blockquote className="text-slate-600">“{n.quote}”</blockquote>}
          <div className="flex gap-3 flex-wrap text-xs mt-2">
            {n.source && (
              <button className="underline" onClick={() => inspect(n.source!)}>
                {current.files.find((f) => f.id === n.source)?.name} {n.page ? 'p. ' + n.page : ''}
              </button>
            )}
            <button
              className="underline"
              onClick={() =>
                update({
                  notes: notes.map((row) =>
                    row.id === n.id ? { ...row, confirmed: !row.confirmed } : row,
                  ),
                })
              }
            >
              {n.confirmed ? 'Unconfirm' : 'Confirm entry'}
            </button>
            <button
              className="underline"
              onClick={() => update({ notes: notes.filter((row) => row.id !== n.id) })}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
    </details>
  );
}
