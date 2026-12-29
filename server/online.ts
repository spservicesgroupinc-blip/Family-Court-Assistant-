import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { createStore } from './store.js';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const DAILY = Number(process.env.DAILY_AI_LIMIT) || 300;

export const key = (process.env.OPENROUTER_API_KEY ?? '').trim();
const client = url ? neon(url) : null;

export const store = createStore(async (text, params) => {
  if (!client) throw new Error('DATABASE_URL is not set.');
  return client.query(text, params) as Promise<any[]>;
});

export const trusted = (request: Request) =>
  request.headers.get('origin') === 'https://' + new URL(request.url).host;

// Vercel sets this header itself, so visitors cannot fake it.
export const caller = (request: Request) => request.headers.get('x-real-ip') ?? 'unknown';

/** Protects OpenRouter credits: 20 requests a minute per visitor and a daily total for the whole site. */
export async function spend(request: Request) {
  const visitor = createHash('sha256').update(caller(request)).digest('hex');
  return (
    (await store.allow('ai:' + visitor, 20, 60000)) &&
    (await store.allow('ai-day:' + new Date().toISOString().slice(0, 10), DAILY, 86400000))
  );
}
