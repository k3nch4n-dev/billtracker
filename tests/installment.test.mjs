import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcInstallment, amountForTerm, progress } from '../v2/js/logic/installment.js';

test('0% splits evenly, last term takes the remainder', () => {
  const r = calcInstallment({ principal: 2122.97, months: 10, type: 'zero' });
  assert.equal(r.per, 212.29);
  assert.equal(r.last, 212.36);
  assert.equal(r.interest, 0);
  assert.equal(Math.round((r.per * 9 + r.last) * 100) / 100, 2122.97);
});

test('flat monthly rate matches a real cash-advance plan', () => {
  // กดเงินสด 5,000 ผ่อน 47 งวด จ่ายจริงงวดละ 157.40 (ประมาณ 1.02% ต่อเดือน)
  const r = calcInstallment({ principal: 5000, months: 47, type: 'flat', rate: 1.02 });
  assert.ok(Math.abs(r.per - 157.4) < 0.05, String(r.per));
});

test('effective annual rate amortises to zero', () => {
  const r = calcInstallment({ principal: 10000, months: 12, type: 'effective', rate: 25 });
  assert.equal(r.per, 950.44);
  assert.ok(Math.abs(r.last - r.per) < 1);
  assert.ok(r.interest > 1400 && r.interest < 1410);
});

test('errors are in Thai and name the missing input', () => {
  assert.equal(calcInstallment({ principal: '', months: 10 }).error, 'ใส่ยอดเต็มก่อน');
  assert.equal(calcInstallment({ principal: 100, months: 0 }).error, 'ใส่จำนวนงวดก่อน');
  assert.equal(calcInstallment({ principal: 100, months: 3, type: 'flat' }).error, 'ใส่อัตราดอกเบี้ย');
});

test('amountForTerm uses the last amount on the final term', () => {
  const plan = { per: 212.29, last: 212.36 };
  assert.equal(amountForTerm(plan, 9, 10), 212.29);
  assert.equal(amountForTerm(plan, 10, 10), 212.36);
  assert.equal(amountForTerm(null, 1, 2), null);
});

test('progress counts terms left and the end month', () => {
  const now = new Date(2026, 11, 21);
  assert.deepEqual(progress({ current: 4, total: 6, paid: false }, now), { current: 4, total: 6, left: 3, endLabel: 'ก.พ.\u00a070', isLast: false });
  assert.equal(progress({ current: 4, total: 6, paid: true }, now).left, 2);
  assert.equal(progress({ current: 6, total: 6 }, now).endLabel, 'ธ.ค.\u00a069');
  assert.equal(progress({ total: null }, now), null);
});

import { closeMonth } from '../v2/js/logic/month.js';
import { parseItemForm } from '../v2/js/logic/items.js';

test('closing the month moves a planned item to its last-term amount', () => {
  const items = [{ id: 'a', name: 'ผ่อน', amount: 212.29, current: 9, total: 10, paid: true, plan: { per: 212.29, last: 212.36 } }];
  const { items: next } = closeMonth(items, [], 'x');
  assert.equal(next[0].current, 10);
  assert.equal(next[0].amount, 212.36);
});

test('form keeps the plan from the calculator', () => {
  const { data } = parseItemForm({ name: 'ผ่อน', amount: '212.29', current: '1', total: '10', planPer: '212.29', planLast: '212.36', planPrincipal: '2122.97', planType: 'zero', planRate: '' });
  assert.deepEqual(data.plan, { principal: 2122.97, type: 'zero', rate: 0, per: 212.29, last: 212.36 });
  assert.equal(parseItemForm({ name: 'x', planPer: '10' }).errors.total, 'ใส่จำนวนงวดทั้งหมด');
});
