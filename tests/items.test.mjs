import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseItemForm, addItem, updateItem, removeItem, restoreItem, groupNames, saveGroup, newId } from '../v2/js/logic/items.js';

const st = () => ({
  items: [
    { id: 'a', name: 'ผ่อนโทรศัพท์', group: 'KTC', amount: 100 },
    { id: 'b', name: 'Netflix', group: 'KTC', amount: 50 },
    { id: 'c', name: 'ไฟ', group: 'บิล', amount: 10 },
  ],
  groups: { KTC: { due: 20, isCard: true } },
  finance: { cards: { KTC: { full: 1000, min: 100 } } },
});

test('parseItemForm: ตรวจข้อมูลและแปลงชนิด', () => {
  assert.deepEqual(parseItemForm({ name: ' ' }).errors.name, 'ใส่ชื่อบิลก่อน');
  assert.ok(parseItemForm({ name: 'x', due: '40' }).errors.due);
  assert.ok(parseItemForm({ name: 'x', current: '5', total: '3' }).errors.current);
  assert.ok(parseItemForm({ name: 'x', amount: 'abc' }).errors.amount);
  const { data } = parseItemForm({ name: ' AIS ', group: 'เน็ต', amount: '1,234.567', current: '', total: '10', due: '', must: true, note: ' n ' });
  assert.deepEqual(data, { name: 'AIS', group: 'เน็ต', amount: 1234.57, current: null, total: 10, due: null, must: true, note: 'n' });
  assert.equal(parseItemForm({ name: 'x', amount: '' }).data.amount, 0);
});

test('add / update / remove / restore', () => {
  const s = st();
  const it = addItem(s, { name: 'ใหม่', group: 'บิล', amount: 5 }, 123);
  assert.equal(it.id, 'i123'); assert.equal(it.paid, false);
  assert.equal(newId(123, s.items), 'i124');
  updateItem(s, 'a', { amount: 200 });
  assert.equal(s.items[0].amount, 200);
  const r = removeItem(s, 'b');
  assert.equal(r.index, 1); assert.equal(s.items.length, 3);
  restoreItem(s, r);
  assert.deepEqual(s.items.map((i) => i.id), ['a', 'b', 'c', 'i123']);
  assert.equal(removeItem(s, 'zz'), null);
});

test('groupNames เรียงตามจำนวนบิล', () => {
  assert.deepEqual(groupNames(st().items), ['KTC', 'บิล']);
});

test('saveGroup: เปลี่ยนชื่อย้ายบิล วันครบกำหนด และยอดบัตรตามไป', () => {
  const s = st();
  const r = saveGroup(s, 'KTC', { name: 'บัตร KTC', due: '25', isCard: true, full: '2000', min: '' });
  assert.equal(r.name, 'บัตร KTC');
  assert.deepEqual(s.items.filter((i) => i.group === 'บัตร KTC').map((i) => i.id), ['a', 'b']);
  assert.deepEqual(s.groups, { 'บัตร KTC': { due: 25, isCard: true } });
  assert.deepEqual(s.finance.cards, { 'บัตร KTC': { full: 2000, min: 0 } });
});

test('saveGroup: ชื่อซ้ำ / ไม่ใช่บัตรแล้วลบยอดบัตร / ล้างวันครบกำหนด', () => {
  const s = st();
  assert.equal(saveGroup(s, 'KTC', { name: 'บิล' }).errors.name, 'มีกลุ่มชื่อนี้อยู่แล้ว');
  saveGroup(s, 'KTC', { name: 'KTC', due: '', isCard: false });
  assert.deepEqual(s.groups.KTC, { isCard: false });
  assert.equal(s.finance.cards.KTC, undefined);
});
