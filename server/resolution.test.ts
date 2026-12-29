import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { resolutionHandler } from './resolution.ts';
import { createStore, type Sql } from './store.ts';
import { sqlite } from './sqlite.ts';

const origin = 'https://demo.test';
const databases: Record<string, () => Promise<{ sql: Sql; close: () => unknown }>> = {
  sqlite: () => sqlite(':memory:'),
  postgres: async () => {
    const db = new PGlite();
    return { sql: async (text, params) => (await db.query(text, params)).rows, close: () => db.close() };
  },
};

function client(handle: (r: Request) => Promise<Response>) {
  return async (session: string, action: string, body: object = {}, status = 200) => {
    const r = await handle(
      new Request(origin + '/api/resolution', {
        method: 'POST',
        headers: { origin, 'X-Session': session, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      }),
    );
    const data = await r.json();
    assert.equal(r.status, status, action + ' ' + (data.error || ''));
    return data;
  };
}

for (const [kind, openDatabase] of Object.entries(databases)) {
  const setup = async (key = '') => {
    const database = await openDatabase();
    const store = createStore(database.sql);
    // Two handlers over one database stand in for two server instances.
    const make = () =>
      client(
        resolutionHandler({
          key,
          store,
          trusted: (r) => r.headers.get('origin') === origin,
          caller: () => crypto.randomUUID(),
        }),
      );
    return { store, close: database.close, call: make(), elsewhere: make() };
  };

  test(kind + ': shared issues enforce membership, consent, invitation and version boundaries', async () => {
    const { call, close } = await setup();
  try {
    const register = async (name: string) =>
      (await call('', 'register', { name, password: crypto.randomUUID() })).session;
    const a = await register('one'),
      b = await register('two'),
      other = await register('three');
    const invite = { guest: 'two', title: 'Pickup', safe: true };
    await call(a, 'invite', { ...invite, safe: false }, 400);
    const first = await call(a, 'invite', invite);
    await call(a, 'revoke', { id: first.room.id });
    await call(b, 'accept', { safe: true, code: first.code }, 403);
    const second = await call(a, 'invite', invite);
    await call(b, 'decline', { code: second.code });
    await call(b, 'accept', { safe: true, code: second.code }, 403);
    const { room, code } = await call(a, 'invite', invite);
    const id = room.id;
    assert.deepEqual((await call(b, 'list')).rooms, []);
    await call(other, 'inspect', { code }, 403);
    await call(b, 'accept', { code, safe: true });
    await call(b, 'accept', { code, safe: true }, 403);
    await call(other, 'message', { id, revision: 2, text: 'x' }, 403);
    await call(a, 'message', { id, revision: 2, text: 'Pickup' });
    await call(a, 'consent', { id, revision: 3 });
    await call(b, 'terms', { id, revision: 4, text: 'Friday' }, 403);
    await call(b, 'consent', { id, revision: 4 });
    await call(b, 'terms', { id, revision: 5, text: 'Friday' });
    await call(a, 'withdraw', { id });
    const after = (await call(a, 'list')).rooms[0];
    assert.deepEqual(after.terms, []);
    assert.deepEqual(after.consents, ['two']);
    assert.equal(after.messages.length, 1);
    await call(b, 'suggest', { id, revision: 7 }, 403);
    await call(a, 'propose', { id, revision: 7, text: 'First' });
    await call(b, 'approve', { id, revision: 8, version: 1 });
    await call(a, 'propose', { id, revision: 9, text: 'Second' });
    assert.deepEqual((await call(a, 'list')).rooms[0].approvals, []);
    await call(b, 'approve', { id, revision: 9, version: 1 }, 409);
    await call(a, 'approve', { id, revision: 10, version: 2 });
    await call(b, 'approve', { id, revision: 11, version: 2 });
    await call(a, 'close', { id });
    assert.equal((await call(b, 'list')).rooms[0].agreements[0].text, 'Second');
    await call(b, 'message', { id, revision: 13, text: 'x' }, 409);
    await call(a, 'logout');
    await call(a, 'list', {}, 401);
  } finally {
    await close();
  }
  });

  test(kind + ': two parents on different servers negotiate, and changes stop the AI', async () => {
    const { call, elsewhere, close } = await setup('test-key');
    const realFetch = globalThis.fetch;
    try {
      const password = crypto.randomUUID();
      const a = (await call('', 'register', { name: 'parent-a', password })).session;
      const b = (await elsewhere('', 'register', { name: 'parent-b', password })).session;
      await call('', 'register', { name: 'parent-a', password }, 400);
      await call('', 'login', { name: 'parent-a', password: crypto.randomUUID() }, 401);
      await elsewhere('', 'login', { name: 'parent-a', password });

      const { room, code } = await call(a, 'invite', { guest: 'parent-b', title: 'Summer', safe: true });
      await elsewhere(b, 'accept', { code, safe: true });
      const latest = async () => (await call(a, 'list')).rooms[0];
      const id = room.id;
      const go = async (who: typeof call, s: string, action: string, body = {}, status = 200) =>
        who(s, action, { id, revision: (await latest()).revision, ...body }, status);
      await go(call, a, 'consent');
      await go(elsewhere, b, 'consent');
      await go(call, a, 'terms', { text: 'Two weeks in June' });
      await go(elsewhere, b, 'terms', { text: 'Two weeks in July' });

      let sent = '';
      const reply = () =>
        Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'Split the summer.' } }] });
      globalThis.fetch = async (_url, init) => ((sent = String(init!.body)), reply());
      await go(elsewhere, b, 'suggest');
      assert.equal((await latest()).suggestion, 'Split the summer.');
      assert.match(sent, /June/);
      assert.doesNotMatch(sent, /parent-a|parent-b|Summer/);

      // A withdraws on one server while the comparison B started runs on another.
      let begun = () => {};
      const started = new Promise<void>((resolve) => (begun = resolve));
      globalThis.fetch = (_url, init) =>
        new Promise<Response>((_, reject) => {
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason));
          begun();
        });
      const running = go(elsewhere, b, 'suggest', {}, 409);
      await started;
      await go(call, a, 'suggest', {}, 400);
      await call(a, 'withdraw', { id });
      await running;
      const after = await latest();
      assert.equal(after.suggestion, '');
      assert.deepEqual(after.terms, []);

      // Two saves of the same version: one wins, the other is told to review.
      const { revision } = await latest();
      const results = await Promise.allSettled([
        call(a, 'message', { id, revision, text: 'one' }),
        elsewhere(b, 'message', { id, revision, text: 'two' }),
      ]);
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      assert.equal((await latest()).messages.length, 1);
    } finally {
      globalThis.fetch = realFetch;
      await close();
    }
  });

  test(kind + ': limits count, block and reset', async () => {
    const { store, call, close } = await setup();
    try {
      assert.deepEqual(
        [await store.allow('x', 2, 60000), await store.allow('x', 2, 60000), await store.allow('x', 2, 60000)],
        [true, true, false],
      );
      assert.equal(await store.allow('y', 1, -1), true);
      assert.equal(await store.allow('y', 1, -1), true);
      for (let i = 0; i < 10; i++)
        await call('', 'login', { name: 'nobody', password: 'x'.repeat(12) }, 401);
      await call('', 'login', { name: 'nobody', password: 'x'.repeat(12) }, 429);
    } finally {
      await close();
    }
  });
}
