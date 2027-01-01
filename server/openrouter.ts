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
import { createGasMirrorStore, DEFAULT_APPS_SCRIPT_URL, gasHandler } from './gas';

type Handler = (request: Request) => Promise<Response>;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

function isSameOriginRequest(req: Parameters<Connect.NextHandleFunction>[0]): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const host = (req.headers['x-forwarded-host']?.toString().split(',')[0]?.trim() || req.headers.host || '').toLowerCase();
    return Boolean(host) && originHost === host;
  } catch {
    return false;
  }
}

/** Lets the development server run the same handlers that run online. */
function serve(url: string, handler: Handler, allowProxiedHost = false): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.url !== url) return next();
    const host = req.headers.host ?? '';
    if (!allowProxiedHost && (!LOCAL.test(host) || !LOOPBACK.includes(req.socket.remoteAddress ?? ''))) {
      res.writeHead(403).end();
      return;
    }
    const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0]?.trim() || 'http';
    const effectiveHost = req.headers['x-forwarded-host']?.toString().split(',')[0]?.trim() || host || '127.0.0.1:3000';
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    try {
      const response = await handler(
        new Request(proto + '://' + effectiveHost + req.url, {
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
  let appsScriptUrl = '';
  let appsScriptSecret = '';
  const start = async (server: ViteDevServer | PreviewServer) => {
    const dir = path.join(homedir(), '.lawapp');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const database = await sqlite(path.join(dir, 'resolution.sqlite'));
    const gasMirror = await createGasMirrorStore(path.join(dir, 'gas-mirror.sqlite'));
    server.httpServer?.once('close', () => {
      database.close();
      gasMirror.close();
    });
    const trusted = (request: Request) => request.headers.get('origin') === new URL(request.url).origin;
    const trustedGas = (request: Request) => {
      const origin = request.headers.get('origin');
      if (!origin) return true;
      try {
        const originHost = new URL(origin).host.toLowerCase();
        const reqHost = new URL(request.url).host.toLowerCase();
        return originHost === reqHost;
      } catch {
        return false;
      }
    };
    server.middlewares.use(serve('/api/openrouter', aiHandler({ key, trusted })));
    server.middlewares.use(
      serve(
        '/api/resolution',
        resolutionHandler({ key, trusted, store: createStore(database.sql), caller: () => 'local' }),
      ),
    );
    server.middlewares.use((req, res, next) => {
      if (req.url === '/api/gas' && req.method === 'POST' && !isSameOriginRequest(req)) {
        res.writeHead(403, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: false, error: 'Untrusted origin.' }));
        return;
      }
      next();
    });
    server.middlewares.use(
      serve(
        '/api/gas',
        gasHandler({
          appsScriptUrl,
          appsScriptSecret,
          mirror: gasMirror,
          trusted: trustedGas,
        }),
        true,
      ),
    );
  };
  return {
    name: 'local-openrouter',
    configResolved(config) {
      if (config.command === 'serve') {
        const loaded = loadEnv(config.mode, config.envDir, '');
        key = (process.env.OPENROUTER_API_KEY || loaded.OPENROUTER_API_KEY || '').trim();
        appsScriptUrl = (process.env.APPS_SCRIPT_URL || loaded.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL).trim();
        appsScriptSecret = (process.env.APPS_SCRIPT_SECRET || loaded.APPS_SCRIPT_SECRET || '').trim();
      }
    },
    configureServer: start,
    configurePreviewServer: start,
  };
}
