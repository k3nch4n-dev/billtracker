import test from 'node:test';
import assert from 'node:assert/strict';
import { pressKey, group } from '../v2/js/logic/amount-input.js';
import { parseItemForm } from '../v2/js/logic/items.js';

const type = (keys, start = '') => [...keys].reduce((v, k) => pressKey(v, k), start);

test('พิมพ์ตัวเลขแล้วใส่คั่นหลักเอง', () => {
  assert.equal(type('1580'), '1,580');
  assert.equal(type('1234567.5'), '1,234,567.5');
});
test('ศูนย์นำหน้า จุดแรก และจุดซ้ำ', () => {
  assert.equal(type('005'), '5');
  assert.equal(type('.5'), '0.5');
  assert.equal(type('1.2.3'), '1.23');
});
test('ทศนิยมไม่เกินสองตำแหน่ง และไม่เกินเก้าหลัก', () => {
  assert.equal(type('9.999'), '9.99');
  assert.equal(type('1234567890'), '123,456,789');
});
test('ปุ่มลบ', () => {
  assert.equal(type('x', '1,580'), '158');
  assert.equal(type('x', '0.5'), '0.');
  assert.equal(type('x', ''), '');
});
test('ค่าจากแป้นบันทึกได้ และข้อความที่ไม่ใช่ตัวเลขไม่ถูกแก้', () => {
  assert.equal(parseItemForm({ name: 'a', amount: type('1234.50') }).data.amount, 1234.5);
  assert.equal(group('abc'), 'abc');
  assert.equal(group(352.55), '352.55');
});
