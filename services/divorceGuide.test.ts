import test from 'node:test';
import assert from 'node:assert/strict';
import { DIVORCE_TOPICS, divorceFacts, divorceGuide, outOfCourt } from './divorceGuide';
import { bytes } from './context';

test('every topic reaches the AI, and topics about children are marked', () => {
  for (const { topic, ask, onlyWithChildren } of DIVORCE_TOPICS) {
    assert.ok(ask.length && ask.every((q) => q.endsWith('?')), topic);
    assert.ok(divorceGuide.includes(topic + (onlyWithChildren ? ' (only if they share children)' : ':')), topic);
  }
});

test('the instructions leave room for a long conversation', () => {
  assert.ok(bytes(divorceGuide + divorceFacts + outOfCourt) < 6000);
});
