import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueDays, effectiveDue, dueText, monthLabel } from '../v2/js/logic/dates.js';
import { dueSoon, groupSummaries } from '../v2/js/logic/priority.js';
import { closeMonth, previewClose } from '../v2/js/logic/month.js';
import { baht } from '../v2/js/logic/money.js';

const day = (y, m, d) => new Date(y, m - 1, d);

test('dueDays: วันเดียวกัน, อนาคต, เลยกำหนด, เลยเกิน 7 วันนับเดือนหน้า', () => {
  assert.equal(dueDays(21, day(2026, 12, 21)), 0);
  assert.equal(dueDays(25, day(2026, 12, 21)), 4);
  assert.equal(dueDays(20, day(2026, 12, 21)), -1);
  assert.equal(dueDays(5, day(2026, 12, 21)), 15); // 5 ม.ค.
  assert.equal(dueDays(null, day(2026, 12, 21)), null);
});

test('dueDays: วันที่ 31 ในเดือนที่มี 30 วัน ใช้วันสุดท้ายของเดือน', () => {
  assert.equal(dueDays(31, day(2026, 11, 28)), 2);
});

test('effectiveDue: ของบิลก่อน แล้วค่อยของกลุ่ม', () => {
  const groups = { KTC: { due: 20 } };
  assert.equal(effectiveDue({ group: 'KTC', due: 5 }, groups), 5);
  assert.equal(effectiveDue({ group: 'KTC' }, groups), 20);
  assert.equal(effectiveDue({ group: 'อื่น' }, groups), null);
  assert.equal(effectiveDue({}, { 'ทั่วไป': { due: 3 } }), 3);
});

test('dueText', () => {
  assert.equal(dueText(-2, 1).tone, 'late');
  assert.equal(dueText(1, 22).text, 'พรุ่งนี้');
  assert.equal(dueText(5, 26).text, 'อีก 5 วัน · วันที่ 26');
});

test('dueSoon: รวมบิลที่ใช้วันของกลุ่มเป็นแถวเดียว และเรียงตามวัน', () => {
  const now = day(2026, 12, 21);
  const items = [
    { id: 'a', name: 'ผ่อนโทรศัพท์', group: 'KTC', amount: 100 },
    { id: 'b', name: 'Netflix', group: 'KTC', amount: 50 },
    { id: 'c', name: 'ค่าไฟ', group: 'บิล', amount: 1000, due: 22 },
    { id: 'd', name: 'ไกล', group: 'บิล', amount: 1, due: 15 }, // เลยไป 6 วัน
    { id: 'e', name: 'จ่ายแล้ว', group: 'บิล', amount: 1, due: 21, paid: true },
    { id: 'f', name: 'ไม่มีวัน', group: 'X', amount: 1 },
    { id: 'g', name: 'ค้าง', group: 'X', amount: 7, carry: true },
    { id: 'h', name: 'อีกนาน', group: 'บิล', amount: 1, due: 30 },
  ];
  const r = dueSoon(items, { KTC: { due: 20 } }, now);
  assert.deepEqual(r.map((x) => x.kind === 'group' ? 'G:' + x.group : x.item.id), ['d', 'g', 'G:KTC', 'c']);
  const ktc = r.find((x) => x.kind === 'group');
  assert.equal(ktc.amount, 150);
  assert.equal(ktc.items.length, 2);
});

test('groupSummaries', () => {
  const s = groupSummaries([
    { group: 'A', amount: 10, paid: true }, { group: 'A', amount: 5 }, { amount: 3 },
  ]);
  const a = s.find((g) => g.name === 'A');
  assert.equal(a.total, 15); assert.equal(a.remaining, 5); assert.equal(a.paidCount, 1);
  assert.ok(s.find((g) => g.name === 'ทั่วไป'));
});

test('closeMonth: เหมือนแอปเดิม', () => {
  const items = [
    { id: '1', name: 'ยังไม่จ่าย', amount: 100, paid: false },
    { id: '2', name: 'ผ่อนจบ', amount: 200, paid: true, current: 10, total: 10, paidAt: 1 },
    { id: '3', name: 'ผ่อนต่อ', amount: 300, paid: true, current: 3, total: 10, carry: true },
    { id: '4', name: 'รายเดือน', amount: 400, paid: true },
  ];
  const prev = previewClose(items);
  assert.deepEqual(prev, { reset: 2, carried: 1, finishing: ['ผ่อนจบ'] });
  const r = closeMonth(items, [], 'ธันวาคม 2569');
  assert.deepEqual(r.finished, ['ผ่อนจบ']);
  assert.equal(r.history[0].total, 1000);
  assert.equal(r.history[0].items.length, 4);
  assert.deepEqual(r.items.map((i) => i.id), ['1', '3', '4']);
  assert.equal(r.items[0].carry, true);
  assert.equal(r.items[1].current, 4);
  assert.equal(r.items[1].carry, false);
  assert.equal(r.items[1].paid, false);
  assert.equal(items[2].current, 3, 'ไม่แก้ array เดิม');
});

test('closeMonth: เก็บประวัติไม่เกิน 24 เดือน', () => {
  const h = Array.from({ length: 24 }, (_, i) => ({ label: String(i) }));
  const r = closeMonth([], h, 'ใหม่');
  assert.equal(r.history.length, 24);
  assert.equal(r.history.at(-1).label, 'ใหม่');
  assert.equal(r.history[0].label, '1');
});

test('baht / monthLabel', () => {
  assert.equal(baht(1234.5), '฿1,234.50');
  assert.equal(baht(1234.5, { decimals: 0 }), '฿1,235');
  assert.equal(monthLabel(day(2026, 12, 1)), 'ธันวาคม 2569');
});
