import { resolutionServer } from './resolution';
import type { Connect, Plugin } from 'vite';
import { loadEnv } from 'vite';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

export function localOpenRouter(): Plugin {
  let key = '';
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    if (req.url !== '/api/openrouter') return next();
    const host = req.headers.host ?? '';
    res.setHeader('Cache-Control', 'no-store');
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    ) {
      res.writeHead(403).end();
      return;
    }
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ configured: !!key }));
      return;
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json'
    ) {
      res.writeHead(403).end();
      return;
    }
    if (!key) {
      res.writeHead(428).end();
      return;
    }
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 52000) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const { model, messages, max_tokens, plugins } = JSON.parse(Buffer.concat(chunks).toString());
      const free = model === 'openrouter/free';
      if (
        (!free && model !== 'z-ai/glm-5.3-flashx-legal') ||
        !Number.isInteger(max_tokens) ||
        max_tokens < 1 ||
        max_tokens > 8192 ||
        !Array.isArray(messages) ||
        !messages.length ||
        !messages.every(
          (m) => ['user', 'assistant', 'system'].includes(m?.role) && typeof m.content === 'string',
        )
      ) {
        res.writeHead(400).end();
        return;
      }
      const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        redirect: 'error',
        signal: abort.signal,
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
        const delay = upstream.headers.get('retry-after');
        if (delay) res.setHeader('Retry-After', delay);
        res.writeHead(upstream.ok ? 502 : upstream.status).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      await pipeline(Readable.fromWeb(upstream.body as any), res);
    } catch (error) {
      if (res.headersSent) res.destroy();
      else res.writeHead(error instanceof SyntaxError ? 400 : 502).end();
    }
  };
  return {
    name: 'local-openrouter',
    configResolved(config) {
      if (config.command === 'serve') {
        key = (
          process.env.OPENROUTER_API_KEY ||
          loadEnv(config.mode, config.envDir, 'OPENROUTER_API_KEY').OPENROUTER_API_KEY ||
          ''
        ).trim();
      }
    },
    configureServer(server) {
      server.middlewares.use(handle);
      const shared = resolutionServer(key);
      server.middlewares.use(shared.handle);
      server.httpServer?.once('close', shared.close);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
      const shared = resolutionServer(key);
      server.middlewares.use(shared.handle);
      server.httpServer?.once('close', shared.close);
    },
  };
}
