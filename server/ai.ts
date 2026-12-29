const MODELS = ['openrouter/free', 'z-ai/glm-5.3-flashx-legal'];

type Options = {
  key: string;
  /** Rejects requests that did not come from this site. */
  trusted: (request: Request) => boolean;
  /** Counts the request against the spending limits. */
  spend?: (request: Request) => Promise<boolean>;
};

/** Passes chat requests to OpenRouter so the key never reaches the browser. */
export function aiHandler({ key, trusted, spend }: Options) {
  const status = (code: number, headers = {}) =>
    new Response(null, { status: code, headers: { 'Cache-Control': 'no-store', ...headers } });

  return async (request: Request): Promise<Response> => {
    if (request.method === 'GET')
      return Response.json({ configured: !!key }, { headers: { 'Cache-Control': 'no-store' } });
    if (request.method !== 'POST' || !trusted(request)) return status(403);
    if (request.headers.get('content-type') !== 'application/json') return status(403);
    if (!key) return status(428);
    try {
      if (Number(request.headers.get('content-length')) > 52000) return status(413);
      const raw = await request.text();
      if (Buffer.byteLength(raw) > 52000) return status(413);
      const { model, messages, max_tokens, plugins } = JSON.parse(raw);
      const free = model === MODELS[0];
      if (
        !MODELS.includes(model) ||
        !Number.isInteger(max_tokens) ||
        max_tokens < 1 ||
        max_tokens > 8192 ||
        !Array.isArray(messages) ||
        !messages.length ||
        !messages.every(
          (m) => ['user', 'assistant', 'system'].includes(m?.role) && typeof m.content === 'string',
        )
      )
        return status(400);
      if (spend && !(await spend(request))) return status(429, { 'Retry-After': '60' });
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        redirect: 'error',
        signal: request.signal,
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: messages.map(({ role, content }) => ({ role, content })),
          max_tokens,
          stream: true,
          stream_options: { include_usage: true },
          ...(free && { provider: { max_price: { prompt: 0, completion: 0 } } }),
          ...(!free &&
            plugins?.[0]?.id === 'web' && { plugins: [{ id: 'web', engine: 'exa', max_results: 6 }] }),
        }),
      });
      if (!upstream.ok || !upstream.body) {
        await upstream.body?.cancel();
        const delay = upstream.headers.get('retry-after');
        return status(upstream.ok ? 502 : upstream.status, delay ? { 'Retry-After': delay } : {});
      }
      return new Response(upstream.body, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' },
      });
    } catch (error) {
      return status(error instanceof SyntaxError ? 400 : 502);
    }
  };
}
