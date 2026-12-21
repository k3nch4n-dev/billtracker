import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setPaid, restorePaid, startOfDay } from '../v2/js/logic/pay.js';
import { dueSoon } from '../v2/js/logic/priority.js';

test('setPaid + restorePaid ย้อนกลับได้ตรงเดิม', () => {
  const items = [{ id: 'a', paid: false }, { id: 'b', paid: true, paidAt: 5 }, { id: 'c', paid: false }];
  const before = setPaid(items, ['a', 'b'], true, 100);
  assert.equal(before.length, 1, 'b จ่ายอยู่แล้ว ไม่นับ');
  assert.deepEqual(items[0], { id: 'a', paid: true, paidAt: 100 });
  assert.equal(items[1].paidAt, 5);
  restorePaid(items, before);
  assert.deepEqual(items[0], { id: 'a', paid: false });
  const b2 = setPaid(items, ['b'], false);
  assert.deepEqual(items[1], { id: 'b', paid: false });
  restorePaid(items, b2);
  assert.deepEqual(items[1], { id: 'b', paid: true, paidAt: 5 });
});

test('dueSoon: บิลที่จ่ายวันนี้ยังอยู่ในรายการ อยู่ท้าย และกลุ่มนับยอดเฉพาะที่ยังไม่จ่าย', () => {
  const now = new Date(2026, 11, 21, 15);
  const today = startOfDay(now);
  const items = [
    { id: 'a', name: 'ไฟ', due: 22, amount: 10, paid: true, paidAt: today + 1000 },
    { id: 'b', name: 'น้ำ', due: 23, amount: 20 },
    { id: 'c', name: 'เก่า', due: 22, amount: 30, paid: true, paidAt: today - 1000 },
    { id: 'd', group: 'KTC', amount: 40, paid: true, paidAt: today + 1 },
    { id: 'e', group: 'KTC', amount: 50 },
  ];
  const r = dueSoon(items, { KTC: { due: 21 } }, now, 7, today);
  assert.deepEqual(r.map((x) => x.kind === 'group' ? 'G' : x.item.id), ['G', 'b', 'a']);
  assert.equal(r[0].amount, 50);
  assert.equal(r[0].paid, false);
  assert.equal(r[2].paid, true);
  assert.equal(dueSoon(items, {}, now).some((x) => x.item && x.item.id === 'a'), false, 'ค่าเริ่มต้นไม่รวมที่จ่ายแล้ว');
});
