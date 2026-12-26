import test from 'node:test';
import assert from 'node:assert/strict';
import { payBills, undoPay, setCash } from '../v2/js/logic/pay.js';
import { updateItem } from '../v2/js/logic/items.js';
import { closeMonth } from '../v2/js/logic/month.js';
import { minAbove } from '../v2/js/logic/card.js';

const make = (cash = 1000) => ({
  items: [{ id: 'a', amount: 100.1 }, { id: 'b', amount: 200.2 }, { id: 'x', amount: 50, excluded: true }],
  groups: {}, finance: { cash },
});

test('จ่ายแล้วเงินที่มีลด เลิกทำแล้วกลับเท่าเดิม ไม่หักบิลที่ไม่นับ', () => {
  const st = make(), before = structuredClone(st);
  const done = payBills(st, ['a', 'b', 'x'], true, 5);
  assert.equal(st.finance.cash, 699.7);
  undoPay(st, done);
  assert.deepEqual(st.items.map((i) => i.cashTaken), [undefined, undefined, undefined]);
  assert.equal(st.finance.cash, before.finance.cash);
});

test('ยกเลิกจ่ายคืนเงิน และเลิกทำการยกเลิกได้', () => {
  const st = make();
  payBills(st, ['a'], true, 5);
  const done = payBills(st, ['a'], false);
  assert.equal(st.finance.cash, 1000);
  undoPay(st, done);
  assert.equal(st.finance.cash, 899.9);
  assert.equal(st.items[0].cashTaken, 100.1);
});

test('ไม่ได้ใส่เงินไว้ ไม่หัก และใส่ยอดใหม่แล้วยกเลิกจ่ายไม่คืนซ้ำ', () => {
  const st = make(0);
  payBills(st, ['a'], true, 5);
  assert.equal(st.finance.cash, 0);
  setCash(st, 500);
  payBills(st, ['b'], true, 5);
  assert.equal(st.finance.cash, 299.8);
  setCash(st, 299.8);
  assert.equal(st.items[1].cashTaken, 200.2, 'ยอดเดิม ไม่ล้าง');
  setCash(st, 400);
  payBills(st, ['a', 'b'], false);
  assert.equal(st.finance.cash, 400);
});

test('แก้ยอดบิลที่จ่ายแล้วปรับส่วนต่าง และปิดรอบล้าง cashTaken', () => {
  const st = make();
  payBills(st, ['a'], true, 5);
  updateItem(st, 'a', { amount: 120 });
  assert.equal(st.finance.cash, 880);
  assert.equal(closeMonth(st.items, [], 'x').items[0].cashTaken, undefined);
});

test('minAbove เฉพาะบัตรที่ใส่ขั้นต่ำไว้และมากกว่ายอดที่จ่าย', () => {
  const st = { groups: { K: { isCard: true }, L: {} }, finance: { cards: { K: { min: 300 }, L: { min: 300 } } } };
  assert.deepEqual([minAbove(st, 'K', 200), minAbove(st, 'K', 300), minAbove(st, 'L', 1), minAbove(st, 'M', 1)], [300, 0, 0, 0]);
});
