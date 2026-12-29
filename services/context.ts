import type { CaseFile, ChatMessage, Workspace } from '../types';

const encoder = new TextEncoder();
export const bytes = (text: string) => encoder.encode(text).length;
export const evidence = (f: CaseFile) =>
  f.origin === 'upload' || (!f.origin && ['PDF Evidence', 'Text File', 'Word Document'].includes(f.type));

export function pages(file: CaseFile) {
  const parts = file.type === 'PDF Evidence' ? file.content.split(/^--- Page (\d+) ---\s*$/gm) : [];
  if (parts.length < 3) return [{ page: 1, text: file.content }];
  const list = [];
  for (let i = 1; i < parts.length; i += 2)
    list.push({ page: Number(parts[i]), text: parts[i + 1].trim() });
  return list;
}

const cache = new WeakMap<CaseFile, ReturnType<typeof split>>();
function split(file: CaseFile) {
  return pages(file).flatMap(({ page, text }) => {
    const chunks = [];
    for (let start = 0; start < text.length; start += 1400) {
      const body = text.slice(start, start + 1600);
      if (body.trim()) chunks.push({ page, start, body, lower: body.toLowerCase() });
      if (start + 1600 >= text.length) break;
    }
    return chunks;
  });
}

export function prepare(
  current: Workspace,
  ids: string[],
  query: string,
  withNotes: boolean,
  budget = 24000,
) {
  const files = current.files.filter((f) => evidence(f) && ids.includes(f.id));
  const terms = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])]
    .filter(
      (t) =>
        ![
          'the',
          'and',
          'for',
          'that',
          'this',
          'with',
          'from',
          'what',
          'how',
          'have',
          'can',
          'are',
          'you',
        ].includes(t),
    )
    .slice(0, 80);
  const notes = withNotes
    ? current.notes
        .filter((n) => n.confirmed && (!n.source || ids.includes(n.source)))
        .map((n) => ({
          kind: n.kind,
          date: n.date,
          text: n.text,
          source: files.find((f) => f.id === n.source)?.name ?? 'User account',
          page: n.page,
          quote: n.quote,
        }))
    : [];
  const context = notes.length
    ? ['User-reviewed notes (retain disputed status)\n' + JSON.stringify(notes)]
    : [];
  const candidates = files.flatMap((file, index) => {
    const chunks = cache.get(file) ?? split(file);
    cache.set(file, chunks);
    return chunks.map((chunk, i) => ({
      ...chunk,
      file,
      index,
      i,
      score: terms.reduce((sum, t) => sum + Number(chunk.lower.includes(t)), 0),
    }));
  });
  // Include each file's strongest match first, then fill remaining space by relevance.
  candidates.sort((a, b) => b.score - a.score);
  const first = new Set<number>();
  const top = candidates.filter((c) => {
    if (first.has(c.index)) return false;
    first.add(c.index);
    return true;
  });
  const used = new Set<(typeof candidates)[number]>();
  let remaining = budget - bytes(context.join(''));
  const counts = files.map(() => 0);
  for (const c of [...top, ...candidates]) {
    if (used.has(c)) continue;
    const line = JSON.stringify({
      file: c.file.name,
      ref: 'D' + (c.index + 1) + ' p.' + c.page + ' §' + (c.i + 1),
      text: c.body,
    });
    const size = bytes(line) + 1;
    if (remaining < 1) break;
    if (size > remaining) continue;
    remaining -= size;
    context.push(line);
    counts[c.index]++;
    used.add(c);
  }
  const omitted = candidates.length - used.size;
  const summary = files.map(
    (f, i) =>
      'D' +
      (i + 1) +
      ' ' +
      f.name +
      ' • ' +
      counts[i] +
      '/' +
      cache.get(f)!.length +
      ' sections' +
      (f.warning ? ' • check extraction' : ''),
  );
  return {
    text: context.join('\n'),
    summary,
    omitted,
    receipt: summary.join('\n') + (notes.length ? '\nConfirmed notes included: ' + notes.length : ''),
    problem:
      remaining < 0
        ? 'Notes exceed the request budget. Reduce notes or deselect them.'
        : counts.some((n) => !n)
          ? 'No readable section fits for at least one source. Select fewer files or check the extraction.'
          : '',
    notes: notes.length,
  };
}

export function recent(history: ChatMessage[], budget = 9000) {
  let remaining = budget;
  let start = history.length;
  while (start > 0) {
    remaining -= bytes(history[start - 1].text) + 100;
    if (remaining < 0) break;
    start--;
  }
  if (history[start]?.role === 'model') start++;
  return history.slice(start);
}
