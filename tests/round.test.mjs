import test from 'node:test';
import assert from 'node:assert/strict';
import { roundMonth, monthLabel, fillDueMonth } from '../v2/js/logic/dates.js';
import { dueSoon, baseName } from '../v2/js/logic/priority.js';

const now = new Date(2026, 11, 26);
const closed = (label) => [{ label }];
const round = (h, at = now) => monthLabel(roundMonth(h, at));

test('รอบถัดจากเดือนที่ปิดล่าสุด ปิดก่อนหรือหลังสิ้นเดือนก็ได้', () => {
  assert.equal(round([]), 'ธันวาคม 2569');
  assert.equal(round(closed('ธันวาคม 2569')), 'มกราคม 2570');
  assert.equal(round(closed('พฤศจิกายน 2569'), new Date(2027, 0, 3)), 'ธันวาคม 2569');
  assert.equal(round(closed('กันยายน 2569')), 'ธันวาคม 2569', 'ไม่ได้ปิดนาน ใช้เดือนนี้');
  assert.equal(round(closed('x')), 'ธันวาคม 2569');
});

test('บิลเก่าที่ไม่มี dueMonth ไม่ย้อนไปก่อนรอบที่เปิดอยู่', () => {
  const items = [{ due: 23 }, { due: 2 }, { due: 23, paid: true }, { due: 23, carry: true }, { due: 20, dueMonth: '2026-12' }, {}, { group: 'K' }];
  fillDueMonth({ items, groups: { K: { due: 29 } }, history: closed('ธันวาคม 2569') }, now);
  assert.deepEqual(items.map((i) => i.dueMonth), ['2027-01', undefined, undefined, undefined, '2026-12', undefined, '2027-01']);
  const open = [{ due: 23 }];
  fillDueMonth({ items: open, groups: {}, history: closed('พฤศจิกายน 2569') }, now);
  assert.equal(open[0].dueMonth, undefined, 'รอบธันวาคมยังไม่ปิด 23 ธ.ค. คือเลยกำหนดจริง');
});

test('baseName ตัดยอดและวงเล็บท้ายชื่อ', () => {
  assert.equal(baseName('ABC สินเชื่อ ฿5,000'), 'ABC สินเชื่อ');
  assert.equal(baseName('ABC สินเชื่อ (หารครึ่ง)'), 'ABC สินเชื่อ');
  assert.equal(baseName('กดเงินสด XY Cash - ฿10,000'), 'กดเงินสด XY Cash');
  assert.equal(baseName('AIS Fiber'), 'AIS Fiber');
  assert.equal(baseName('(x)'), '(x)');
});

test('บิลใบเดียวกันวันเดียวกันรวมเป็นแถวเดียว ข้ามกลุ่มได้', () => {
  const b = (id, name, o = {}) => ({ id, name, amount: 100, due: 1, ...o });
  const items = [b('1', 'UP ฿5,000', { group: 'G' }), b('2', 'UP ฿6,000', { group: 'G' }), b('3', 'UP (ครึ่ง)'), b('4', 'UP ฿1', { due: 2 }), b('5', 'อื่น')];
  const r = dueSoon(items, { G: { excluded: true } }, now, 7, +now);
  assert.deepEqual(r.map((x) => x.kind), ['bundle', 'item', 'item']);
  assert.deepEqual([r[0].name, r[0].items.length, r[0].amount, r[0].uncounted, r[0].paid], ['UP', 3, 300, 200, false]);
  items[0].paid = true; items[0].paidAt = +now;
  assert.equal(dueSoon(items, {}, now, 7, +now)[0].amount, 200);
  for (const i of items.slice(0, 3)) { i.paid = true; i.paidAt = +now; }
  const done = dueSoon(items, {}, now, 7, +now).find((x) => x.kind === 'bundle');
  assert.deepEqual([done.paid, done.amount], [true, 300]);
});
