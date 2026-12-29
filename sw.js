// The production build prepends the version and exact list of public assets.
const prefix = 'grown-ups-shell-';
const name = prefix + shell.version;
const assets = new Set(shell.urls.filter(path => path !== '/index.html'));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    const entry = await fetch('/index.html', { cache: 'reload' });
    if (!entry.ok || !entry.headers.get('content-type')?.includes('text/html')) {
      throw new Error('Could not load app');
    }
    // A protected preview must always recheck credentials before opening cases.
    if (entry.headers.has('X-Private-Demo') || entry.headers.get('cache-control')?.includes('no-store')) return;
    await cache.addAll([...assets].map(path => new Request(path, { cache: 'reload' })));
    await cache.put('/index.html', entry);
  })());
});

// Wait for existing tabs to close so an update never interrupts a draft.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => {
      const cached = await caches.open(name).then(cache => cache.match('/index.html', { ignoreVary: true }));
      return cached || new Response(
        '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Grown Ups Divorce</title>' +
        '<main style="font:18px system-ui;color:#102a43;margin:12vh auto;padding:20px;max-width:32rem">' +
        '<h1>Grown Ups Divorce</h1><p>Reconnect to open this private workspace.</p><a href="/">Try again</a></main>',
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
      );
    }));
  } else if (!url.search && assets.has(url.pathname)) {
    event.respondWith(caches.open(name).then(async cache => (await cache.match(request, { ignoreVary: true })) || fetch(request)));
  }
});
