import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFields } from './src/budget.js';

test('a value keeps every colon and equals sign after the first separator', () => {
  assert.deepEqual(parseFields('endpoint=https://example.org:8443/a?b=c\nnote: x=y'), {
    endpoint: 'https://example.org:8443/a?b=c',
    note: 'x=y',
  });
});

test('lines without a separator are skipped and keys and values are trimmed', () => {
  assert.deepEqual(parseFields('signatures = 4\nno separator here\n\n  accounts:12 '), {
    signatures: '4',
    accounts: '12',
  });
});
