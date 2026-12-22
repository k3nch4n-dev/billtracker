import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countedItems, isExcluded } from '../v2/js/logic/totals.js';
import { closeMonth } from '../v2/js/logic/month.js';
import { saveGroup, parseItemForm } from '../v2/js/logic/items.js';
import { dueSoon, groupSummaries } from '../v2/js/logic/priority.js';
import { memoryStorage } from './helpers.mjs';
import { createStore } from '../v2/js/store.js';
import { setMasked } from '../v2/js/logic/money.js';
import * as home from '../v2/js/screens/home.js';
import * as finance from '../v2/js/screens/finance.js';
import * as history from '../v2/js/screens/history.js';
import * as group from '../v2/js/screens/group.js';

const items = () => [
  { id: 'a', name: 'ไฟ', group: 'บ้าน', amount: 1000, paid: false },
  { id: 'b', name: 'น้ำ', group: 'บ้าน', amount: 200, paid: true },
  { id: 'c', name: 'Proud', group: 'เพื่อน', amount: 3858.86, paid: true },
  { id: 'd', name: 'iPad', group: 'เพื่อน', amount: 700, paid: false },
];
const groups = () => ({ 'เพื่อน': { excluded: true } });

test('countedItems: ตัดเฉพาะกลุ่มที่ตั้งไว้ รวมบิลใหม่ในกลุ่มนั้น', () => {
  assert.deepEqual(countedItems(items(), groups()).map((i) => i.id), ['a', 'b']);
  assert.equal(countedItems(items(), {}).length, 4);
  assert.equal(isExcluded({ group: 'เพื่อน' }, groups()), true);
  assert.equal(isExcluded({}, { 'ทั่วไป': { excluded: true } }), true);
});

test('closeMonth: ยอดประวัติไม่รวมกลุ่มที่ไม่นับ แต่ยังเก็บรายการ และยังเริ่มรอบใหม่ให้', () => {
  const r = closeMonth(items(), [], 'x', groups());
  assert.equal(r.history[0].total, 1200);
  assert.deepEqual(r.history[0].items.map((i) => !!i.excluded), [false, false, true, true]);
  assert.equal(r.items.find((i) => i.id === 'c').paid, false);
  assert.equal(r.items.find((i) => i.id === 'd').carry, true);
});

test('saveGroup: ตั้งและยกเลิกไม่นับในยอดรวม และตามไปเมื่อเปลี่ยนชื่อ', () => {
  const s = { items: items(), groups: {}, finance: { cards: {} } };
  saveGroup(s, 'เพื่อน', { name: 'กิ๊ก', excluded: true });
  assert.equal(s.groups['กิ๊ก'].excluded, true);
  saveGroup(s, 'กิ๊ก', { name: 'กิ๊ก', excluded: false });
  assert.equal('excluded' in s.groups['กิ๊ก'], false);
});

test('ทุกหน้าใช้ยอดเดียวกัน และหน้ากลุ่มยังแสดงยอดจริง', () => {
  setMasked(false);
  const store = createStore(memoryStorage());
  Object.assign(store.state, { items: items(), groups: groups(), finance: { cash: 5000, income: 12000, cards: {} } });
  const ctx = { store, sync: { status: { state: 'off' } } };
  const h = home.render(ctx).toString();
  assert.match(h, /data-count="1000"/);
  assert.match(h, /1 จาก 2/);
  const f = finance.render(ctx).toString();
  assert.match(f, /พอ เหลือ ฿4,000/);
  assert.match(f, />10%</);
  assert.match(history.render(ctx).toString(), /฿1,200/);
  const g = group.render(ctx, 'เพื่อน').toString();
  assert.match(g, /฿3,858\.86/);
  assert.match(g, /ไม่นับในยอดรวม/);
});

test('หน้ากลุ่ม: กลุ่มไม่มีวันครบกำหนด ใช้วันของบิลที่ใกล้สุด', () => {
  const store = createStore(memoryStorage());
  store.state.items = [{ id: 'a', name: 'x', group: 'ก', amount: 1, due: new Date().getDate() }];
  const g = group.render({ store, sync: { status: { state: 'off' } } }, 'ก').toString();
  assert.doesNotMatch(g, /undefined/);
});

test('ไม่นับรายบิล: ยอดรวม แถวใกล้ครบกำหนด และสรุปกลุ่ม', () => {
  const list = [
    { id: 'a', name: 'x', group: 'KTC', amount: 100, paid: false },
    { id: 'b', name: 'y', group: 'KTC', amount: 40, paid: false, excluded: true },
  ];
  const gs = { KTC: { due: 22 } };
  assert.deepEqual(countedItems(list, gs).map((i) => i.id), ['a']);
  const soon = dueSoon(list, gs, new Date(2026, 11, 21));
  assert.deepEqual(soon.map((s) => [s.group, s.excluded, s.amount]), [['KTC', false, 100], ['KTC', true, 40]]);
  const [s] = groupSummaries(list, gs);
  assert.deepEqual([s.remaining, s.uncounted, s.excluded, s.allPaid], [100, 40, false, false]);
  list[0].paid = true;
  assert.equal(groupSummaries(list, gs)[0].allPaid, false);
  assert.equal(closeMonth(list, [], 'x', gs).items.find((i) => i.id === 'b').excluded, true);
});

test('parseItemForm: ตั้งและยกเลิกไม่นับรายบิล', () => {
  assert.equal(parseItemForm({ name: 'x', excluded: true }).data.excluded, true);
  const it = Object.assign({ excluded: true }, parseItemForm({ name: 'x', excluded: false }).data);
  assert.equal('excluded' in JSON.parse(JSON.stringify(it)), false);
});
