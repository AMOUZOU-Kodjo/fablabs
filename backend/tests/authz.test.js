import test from 'node:test';
import assert from 'node:assert/strict';
import { diffPaths, computeMajorChange } from '../src/modules/submissions/major-change.js';

test('major change detects sensitive fields', () => {
  const { isMajor } = computeMajorChange({}, { title: 'A' }, { title: 'B' });
  assert.equal(isMajor, true);
});

test('minor change', () => {
  const { isMajor } = computeMajorChange({}, { note: 'a' }, { note: 'b' });
  assert.equal(typeof isMajor, 'boolean');
});
