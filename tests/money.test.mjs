import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baht, setMasked, isMasked, MASK } from '../v2/js/logic/money.js';

test('baht hides amounts when masked and shows them again', () => {
  assert.equal(baht(1250, { decimals: 0 }), '฿1,250');
  setMasked(true);
  assert.ok(isMasked());
  assert.equal(baht(1250), MASK);
  setMasked(false);
  assert.equal(baht(1250.5), '฿1,250.50');
});
