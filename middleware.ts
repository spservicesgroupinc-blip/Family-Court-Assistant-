import { createHash, timingSafeEqual } from 'node:crypto';
import { next } from '@vercel/functions';

export const config = { runtime: 'nodejs' };

const digest = (text: string) => createHash('sha256').update(text).digest();

/** Keeps the whole demo, pages and AI included, behind one password. Any username works. */
export default function middleware(request: Request) {
  const password = process.env.DEMO_PASSWORD ?? '';
  if (password.length < 12)
    return new Response('Set DEMO_PASSWORD (at least 12 characters) in the project settings.', {
      status: 503,
    });
  const [scheme, encoded] = (request.headers.get('authorization') ?? '').split(' ');
  if (scheme?.toLowerCase() === 'basic' && encoded) {
    const given = Buffer.from(encoded, 'base64').toString();
    if (timingSafeEqual(digest(given.slice(given.indexOf(':') + 1)), digest(password))) return next();
  }
  return new Response('A password is needed to view this demo.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Private demo", charset="UTF-8"', 'Cache-Control': 'no-store' },
  });
}
