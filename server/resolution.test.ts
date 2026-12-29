import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { resolutionServer } from './resolution.ts';

test('shared issues enforce membership, consent, invitation and version boundaries', async () => {
  const api = resolutionServer('', ':memory:');
  const server = createServer((req, res) => api.handle(req, res, () => res.writeHead(404).end()));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error();
  const origin = 'http://127.0.0.1:' + address.port;
  async function call(session: string, action: string, body: object = {}, status = 200) {
    const r = await fetch(origin + '/api/resolution', {
      method: 'POST',
      headers: { origin, Authorization: 'Bearer ' + session, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...body }),
    });
    const data = await r.json();
    assert.equal(r.status, status, action + ' ' + (data.error || ''));
    return data;
  }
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
    server.close();
    api.close();
  }
});
