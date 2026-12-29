import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyCase } from './workspace';
import { bytes, prepare, recent, pages } from './context';

test('retrieval reaches the end of a long file and discloses omissions within budget', () => {
  const current = emptyCase('Retrieval');
  const content =
    readFileSync('index.css', 'utf8').repeat(8) + '\n' + readFileSync('services/context.ts', 'utf8');
  assert.ok(content.indexOf('TextEncoder') > 10000);
  current.files = [{ id: '1', name: 'Source', type: 'Text File', dateAdded: 0, content }];
  const result = prepare(current, ['1'], 'TextEncoder', false, 4200);
  assert.match(result.text, /TextEncoder/);
  assert.ok(bytes(result.text) <= 4200);
  assert.ok(result.omitted > 0);
  assert.equal(result.problem, '');
});

test('only selected uploads and explicitly confirmed notes enter context', () => {
  const current = emptyCase('Selection');
  const text = readFileSync('package.json', 'utf8');
  current.files = ['Motion', 'Research', 'Proposal', 'Text File'].map((type) => ({
    id: type,
    type,
    name: type,
    dateAdded: 0,
    content: text,
  }));
  const ids = current.files.map((f) => f.id);
  current.notes = [
    { id: '1', kind: 'Event', date: '', text: 'pending', confirmed: false },
    { id: '2', kind: 'Event', date: '', text: 'selected', confirmed: true, source: 'Text File' },
  ];
  assert.equal(prepare(current, ids.slice(0, 3), '', true).text, '');
  const selected = prepare(current, ids, '', true);
  assert.equal(selected.notes, 1);
  assert.equal(selected.summary.length, 1);
  assert.equal(prepare(current, ids, '', false).notes, 0);
  assert.equal(prepare(current, [], '', false).text, '');
});

test('preserves PDF page indices and rejects a document made only of empty page labels', () => {
  const current = emptyCase('Page parsing');
  const file = {
    id: 'p',
    name: 'PDF',
    type: 'PDF Evidence',
    dateAdded: 0,
    content: '--- Page 1 ---\n\n--- Page 2 ---\n',
  };
  current.files = [file];
  assert.ok(prepare(current, ['p'], '', false).problem);
  assert.equal(pages({ ...file, content: file.content + 'Document' }).at(-1)?.page, 2);
});

test('oversized history cannot displace the current question', () => {
  assert.deepEqual(recent([{ id: '1', role: 'user', timestamp: 0, text: 'x'.repeat(10000) }]), []);
});
