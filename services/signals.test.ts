import test from 'node:test';
import assert from 'node:assert/strict';
import { mentionsDanger, readSignals } from './signals';

test('signals are read and removed from the visible reply', () => {
  assert.deepEqual(readSignals('That sounds hard.\n[[situation: divorced]]\n[[safety]]'), {
    text: 'That sounds hard.',
    situation: 'divorced',
    safety: true,
  });
  assert.equal(readSignals('Hi [[situation:other]]').situation, undefined);
});

test('a half-streamed signal never shows', () => {
  for (const part of ['Hi\n[', 'Hi\n[[', 'Hi\n[[situ', 'Hi\n[[safety]']) {
    assert.equal(readSignals(part).text, 'Hi');
  }
  assert.equal(readSignals('Pickup at [school] works').text, 'Pickup at [school] works');
});

test('possible danger is caught without the AI', () => {
  for (const text of [
    'He took my phone and said if I leave he will make sure I never see the kids',
    'She hit me last night',
    'There is a no-contact order',
    'I am scared of him',
    'He won’t let me leave',
  ])
    assert.equal(mentionsDanger(text), true, text);
  for (const text of ['She is late every Friday', 'We fight about summer', 'I am ready to go back to court'])
    assert.equal(mentionsDanger(text), false, text);
});
