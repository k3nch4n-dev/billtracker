import test from 'node:test';
import assert from 'node:assert/strict';
import { payoffOrder, payoffPlan, currentBalance, monthAt, parseDebtForm } from '../v2/js/logic/payoff.js';

const now = new Date(2027, 0, 15);
const debt = (id, balance, rate, min) => ({ id, name: id, balance, rate, min, asOf: '2027-01' });
const DEBTS = [
  debt('big', 100000, 18, 3000), debt('loan', 60000, 21, 2000), debt('mid', 12000, 22, 800),
  debt('card', 25000, 15, 2000), debt('small', 3000, 15, 300), debt('phone', 20000, 0, 1000),
];

test('ก้อนเล็กก่อน แล้วดอกแพงก่อน ดอกใกล้กันเอาก้อนเล็ก หนี้ 0% ท้ายสุด', () => {
  assert.deepEqual(payoffOrder(DEBTS).map((d) => d.id), ['small', 'mid', 'loan', 'big', 'card', 'phone']);
});

test('ก้อนเดียว จ่ายตามงวด ตรงกับสูตรผ่อน', () => {
  const p = payoffPlan([debt('a', 10000, 12, 888.49)], 0, now);
  assert.equal(p.months, 12);
  assert.ok(Math.abs(p.interest - 661.85) < 0.1);
  assert.equal(p.saved, 0);
});

test('โปะเพิ่มแล้วหมดเร็วขึ้นและเสียดอกน้อยลง', () => {
  const a = payoffPlan(DEBTS, 0, now), b = payoffPlan(DEBTS, 2000, now);
  assert.ok(a.months < a.base.months && a.saved > 0);
  assert.ok(b.months < a.months && b.interest < a.interest);
  assert.ok(b.rows.every((r) => r.month >= 1 && r.month <= b.months));
});

test('เงินโปะไม่ไปลงหนี้ 0%', () => {
  const p = payoffPlan([debt('phone', 12000, 0, 1000)], 5000, now);
  assert.equal(p.months, 12);
  assert.equal(p.interest, 0);
});

test('จ่ายไม่พอดอกเบี้ย ไม่วนไม่รู้จบ', () => {
  const p = payoffPlan([debt('a', 100000, 24, 1500)], 0, now);
  assert.equal(p.months, null);
  assert.equal(p.saved, null);
  assert.equal(p.rows[0].month, null);
});

test('ยอดลดเองตามเดือนที่ผ่านไป และหายจากแผนเมื่อหมด', () => {
  const d = debt('a', 1000, 12, 500);
  assert.equal(currentBalance(d, now), 1000);
  assert.equal(currentBalance(d, new Date(2027, 1, 1)), 510);
  assert.equal(payoffPlan([d], 0, new Date(2027, 5, 1)), null);
  assert.equal(payoffPlan(undefined, 0, now), null);
});

test('ป้ายเดือนข้ามปี', () => {
  assert.equal(monthAt(1, now), 'ม.ค.\u00a070');
  assert.equal(monthAt(13, now), 'ม.ค.\u00a071');
});

test('ฟอร์มหนี้: ตรวจค่าและเก็บเดือนของยอด', () => {
  assert.deepEqual(parseDebtForm({ name: ' A ', balance: '1,000', rate: '0', min: '100' }, now).data, { name: 'A', balance: 1000, rate: 0, min: 100, asOf: '2027-01' });
  assert.deepEqual(Object.keys(parseDebtForm({ name: '', balance: '', rate: '', min: '' }, now).errors), ['name', 'balance', 'rate', 'min']);
  assert.ok(parseDebtForm({ name: 'A', balance: '100000', rate: '24', min: '1500' }, now).errors.min);
});
