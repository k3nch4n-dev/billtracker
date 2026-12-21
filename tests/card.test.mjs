import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardAmounts, clearStatementAmounts } from '../v2/js/logic/card.js';
import { saveGroup } from '../v2/js/logic/items.js';

const state = () => ({
  items: [{ name: 'a', group: 'KTC', amount: 1000, paid: true }, { name: 'b', group: 'KTC', amount: 2122.5 }, { name: 'c', group: 'อื่น', amount: 99 }],
  groups: { KTC: { isCard: true } },
  finance: { cards: { KTC: {} } },
});

test('estimates full from the group and min at 8% rounded up', () => {
  const c = cardAmounts(state(), 'KTC');
  assert.equal(c.full, 3122.5);
  assert.equal(c.min, 250);
  assert.ok(c.fullEst && c.minEst);
});

test('statement amounts override the estimate', () => {
  const s = state(); s.finance.cards.KTC = { full: 3500, min: 300 };
  const c = cardAmounts(s, 'KTC');
  assert.deepEqual([c.full, c.min, c.fullEst, c.minEst], [3500, 300, false, false]);
  const s2 = state(); s2.finance.cards.KTC = { full: 5000 };
  assert.equal(cardAmounts(s2, 'KTC').min, 400);
});

test('blank fields in group settings go back to estimates', () => {
  const s = state(); s.finance.cards.KTC = { full: 3500, min: 300 };
  saveGroup(s, 'KTC', { name: 'KTC', due: '', isCard: true, full: '', min: '' });
  assert.deepEqual(s.finance.cards.KTC, {});
});

test('closing the month clears statement amounts only', () => {
  const f = clearStatementAmounts({ cash: 1, cards: { KTC: { full: 1, min: 2, isCard: true } } });
  assert.deepEqual(f, { cash: 1, cards: { KTC: { isCard: true } } });
});
