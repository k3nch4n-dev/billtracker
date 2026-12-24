import test from 'node:test';
import assert from 'node:assert/strict';
import { itemDueDays, itemDueDate, isCarried, nextDueMonth, dateKey } from '../v2/js/logic/dates.js';
import { dueSoon } from '../v2/js/logic/priority.js';
import { calendar } from '../v2/js/logic/calendar.js';
import { closeMonth } from '../v2/js/logic/month.js';
import { splitDue, groupDueMonth, saveGroup } from '../v2/js/logic/items.js';

const now = new Date(2026, 11, 24);
const ais = { id: 'a', name: 'AIS', amount: 1, due: 23, dueMonth: '2026-12' };
const fiber = { id: 'b', name: 'AIS Fiber', amount: 1, due: 20, dueMonth: '2027-01' };

test('AIS 23 ธ.ค. เลยกำหนด 1 วัน ส่วน AIS Fiber 20 ม.ค. ยังไม่ถึง', () => {
  assert.equal(itemDueDays(ais, {}, now), -1);
  assert.equal(itemDueDays(fiber, {}, now), 27);
  assert.deepEqual(dueSoon([ais, fiber], {}, now).map((s) => s.item.id), ['a']);
  assert.deepEqual(calendar([ais, fiber], {}, now).days.map((d) => d.offset), [-1, 27]);
});

test('ไม่มี dueMonth ใช้การเดาเดิม และเลยกำหนดนานแล้วไม่กระโดดเมื่อมี dueMonth', () => {
  assert.equal(itemDueDays({ due: 20 }, {}, now), -4);
  assert.equal(itemDueDays(ais, {}, new Date(2027, 0, 5)), -13);
  assert.equal(itemDueDays({ due: 20, dueMonth: 'xx' }, {}, now), -4);
});

test('วันที่ 31 ในเดือนสั้น', () => {
  assert.equal(dateKey(itemDueDate({ due: 31, dueMonth: '2027-02' }, {}, now)), '2027-02-28');
});

test('ปิดรอบ: จ่ายแล้วเลื่อนไปเดือนถัดไป ยังไม่จ่ายคงเดือนเดิม', () => {
  const end = new Date(2026, 11, 31);
  const r = closeMonth([{ ...ais, paid: true, paidAt: +now }, fiber, { id: 'c', due: 1, amount: 1, paid: true, paidAt: +now }, { id: 'd', group: 'K', amount: 1, paid: true, paidAt: +now }, { id: 'e', amount: 1, paid: true }], [], 'x', { K: { due: 2 } }, end).items;
  assert.deepEqual(r.map((i) => i.dueMonth), ['2027-01', '2027-01', '2027-02', '2027-02', undefined]);
  assert.equal(r[1].carry, true);
  assert.equal(isCarried(r[1], {}, end), false, 'ยังไม่ถึงกำหนด ไม่ใช่บิลค้าง');
  assert.equal(isCarried(r[1], {}, new Date(2027, 0, 21)), true);
});

test('nextDueMonth: จ่ายช้า ข้ามปี และค้างหลายเดือน', () => {
  assert.equal(nextDueMonth({ due: 5, paid: true, paidAt: +new Date(2026, 11, 14) }, {}, new Date(2026, 11, 31)), '2027-01');
  assert.equal(nextDueMonth({ due: 23, dueMonth: '2026-12', paid: true }, {}, new Date(2027, 0, 31)), '2027-02');
  assert.equal(nextDueMonth({ due: 31, dueMonth: '2026-12', paid: true }, {}, new Date(2026, 11, 31)), '2027-01');
});

test('ฟอร์ม: แยกวันกับเดือน และวันของกลุ่มส่งเดือนให้บิลในกลุ่ม', () => {
  assert.deepEqual(splitDue('2027-01-20'), { due: 20, dueMonth: '2027-01' });
  assert.deepEqual(splitDue(''), { due: null, dueMonth: undefined });
  const st = { items: [{ id: '1', group: 'K' }, { id: '2', group: 'K', due: 3 }, { id: '3', group: 'อื่น' }], groups: {}, finance: {} };
  saveGroup(st, 'K', { name: 'K', ...splitDue('2027-01-20') });
  assert.deepEqual(st.items.map((i) => i.dueMonth), ['2027-01', undefined, undefined]);
  assert.equal(st.groups.K.due, 20);
  assert.equal(groupDueMonth(st.items, 'K'), '2027-01');
  assert.equal(groupDueMonth(st.items, 'K', '1'), undefined);
});
