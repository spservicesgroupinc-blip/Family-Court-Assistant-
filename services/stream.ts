export type Run = { signal: AbortSignal; report: (message: string) => void; onText?: (text: string) => void };
export async function readStream(response: Response, run: Run, stage: string) {
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (!reader) throw new Error('No response stream.');
  const links = new Map<string, string>();
  let buffer = '',
    finish = '',
    done = false,
    last = 0,
    text = '',
    model = '',
    tokens = 0;
  try {
    while (!done) {
      const chunk = await reader.read();
      buffer += chunk.value ?? '';
      const lines = buffer.split('\n');
      buffer = chunk.done ? '' : lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (raw === '[DONE]') {
          done = true;
          break;
        }
        if (!raw) continue;
        const data = JSON.parse(raw);
        const choice = data.choices?.[0];
        if (data.error || choice?.error)
          throw new Error('The provider interrupted generation. Retry with less context.');
        if (data.model) model = data.model;
        if (data.usage?.total_tokens) tokens = data.usage.total_tokens;
        if (choice?.finish_reason) finish = choice.finish_reason;
        const delta = choice?.delta;
        if (typeof delta?.content === 'string') text += delta.content;
        for (const a of delta?.annotations ?? []) {
          const c = a.url_citation;
          if (a.type === 'url_citation' && c && /^https?:\/\//i.test(c.url))
            links.set(c.url, c.title || c.url);
        }
        if (Date.now() - last > 250 && text) {
          run.report(stage + ' • ' + text.length.toLocaleString() + ' characters');
          last = Date.now();
        }
      }
      if (text) run.onText?.(text);
      if (chunk.done) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  run.signal.throwIfAborted();
  if (!['stop', 'length'].includes(finish) || !text.trim())
    throw new Error(
      finish === 'length'
        ? 'Output limit reached. Narrow the request to one issue. Nothing was saved.'
        : 'Response incomplete or empty. Nothing was saved. Please retry.',
    );
  return {
    incomplete: finish === 'length',
    text,
    model: (model || 'Model unreported') + (tokens ? ' • ' + tokens + ' tokens' : ''),
    sources: Array.from(links, ([uri, title]) => ({ uri, title })),
  };
}
