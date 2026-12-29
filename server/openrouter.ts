import type { Connect, Plugin, ViteDevServer, PreviewServer } from 'vite';
import { loadEnv } from 'vite';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { aiHandler } from './ai';
import { resolutionHandler } from './resolution';
import { createStore } from './store';
import { sqlite } from './sqlite';

type Handler = (request: Request) => Promise<Response>;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

/** Lets the development server run the same handlers that run online. */
function serve(url: string, handler: Handler): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.url !== url) return next();
    const host = req.headers.host ?? '';
    if (!LOCAL.test(host) || !LOOPBACK.includes(req.socket.remoteAddress ?? '')) {
      res.writeHead(403).end();
      return;
    }
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      const response = await handler(
        new Request('http://' + host + req.url, {
          method: req.method,
          headers: req.headers as Record<string, string>,
          signal: abort.signal,
          ...(req.method === 'POST' && { body: Readable.toWeb(req) as any, duplex: 'half' }),
        } as RequestInit),
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) await pipeline(Readable.fromWeb(response.body as any), res);
      else res.end();
    } catch {
      if (res.headersSent) res.destroy();
      else res.writeHead(500).end();
    }
  };
}

/** Runs the AI connection, accounts and shared issues on this computer during development. */
export function localOpenRouter(): Plugin {
  let key = '';
  const start = async (server: ViteDevServer | PreviewServer) => {
    const dir = path.join(homedir(), '.lawapp');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const database = await sqlite(path.join(dir, 'resolution.sqlite'));
    server.httpServer?.once('close', database.close);
    const trusted = (request: Request) => request.headers.get('origin') === new URL(request.url).origin;
    server.middlewares.use(serve('/api/openrouter', aiHandler({ key, trusted })));
    server.middlewares.use(
      serve(
        '/api/resolution',
        resolutionHandler({ key, trusted, store: createStore(database.sql), caller: () => 'local' }),
      ),
    );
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
    configureServer: start,
    configurePreviewServer: start,
  };
}
