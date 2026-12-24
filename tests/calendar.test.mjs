import test from 'node:test';
import assert from 'node:assert/strict';
import { calendar, monthGrid } from '../v2/js/logic/calendar.js';

const now = new Date(2026, 11, 24);
const bill = (o) => ({ id: o.name, amount: 100, paid: false, group: 'ก', ...o });
const offsets = (items, groups, at = now) => calendar(items, groups, at).days.map((d) => [d.offset, d.items.map((i) => i.name)]);

test('บิลอยู่ที่วันครบกำหนดของรอบนี้ ข้ามปีได้ และใช้วันของกลุ่มเมื่อบิลไม่ได้ตั้งเอง', () => {
  const cal = calendar([bill({ name: 'a', due: 29 }), bill({ name: 'b' })], { ก: { due: 1 } }, now);
  assert.deepEqual(cal.days.map((d) => d.offset), [5, 8]);
  assert.equal(cal.last - cal.first, 1);
  assert.equal(cal.start, 2026 * 12 + 11);
});

test('ไม่มีวันครบกำหนดแยกไว้ และบิล 0 บาทไม่แสดง', () => {
  const cal = calendar([bill({ name: 'a' }), bill({ name: 'b', due: 29, amount: 0 })], {}, now);
  assert.equal(cal.days.length, 0);
  assert.deepEqual(cal.undated.items.map((i) => i.name), ['a']);
});

test('บิลที่จ่ายแล้วอยู่วันเดิม ไม่กระโดดไปเดือนหน้า', () => {
  const paid = bill({ name: 'a', due: 22, paid: true, paidAt: +new Date(2026, 11, 22, 20) });
  assert.deepEqual(offsets([paid], {}, new Date(2027, 0, 3)), [[-12, ['a']]]);
  const early = bill({ name: 'b', due: 1, paid: true, paidAt: +new Date(2026, 11, 24, 9) });
  assert.deepEqual(offsets([early], {}), [[8, ['b']]]);
});

test('บิลค้างจากเดือนก่อนขึ้นวันนี้', () => {
  const cal = calendar([bill({ name: 'a', due: 10, carry: true }), bill({ name: 'b', carry: true })], {}, now);
  assert.deepEqual(cal.days.map((d) => [d.offset, d.carry, d.items.length]), [[0, true, 2]]);
});

test('วันเดียวกันรวมเป็นกลุ่ม แถวที่ไม่นับอยู่ท้าย', () => {
  const cal = calendar([bill({ name: 'x', due: 1, group: 'ข', amount: 900 }), bill({ name: 'a', due: 1 }), bill({ name: 'b', due: 1 })], { ข: { excluded: true } }, now);
  assert.deepEqual(cal.days[0].rows.map((r) => [r.group, r.items.length, r.excluded]), [['ก', 2, false], ['ข', 1, true]]);
});

test('ตารางเดือนเริ่มวันจันทร์และเต็มสัปดาห์', () => {
  const g = monthGrid(2027 * 12);
  assert.equal(g.length, 35);
  assert.equal(g[0].getDay(), 1);
  assert.equal(g[4].getDate(), 1);
  assert.equal(monthGrid(2026 * 12 + 1).length % 7, 0);
});

test('service worker เก็บไฟล์ใหม่ไว้ใช้ตอนไม่มีเน็ต', async () => {
  const { readFile, access } = await import('node:fs/promises');
  const core = (await readFile(new URL('../sw.js', import.meta.url), 'utf8')).match(/'(v2\/[^']+)'/g).map((s) => s.slice(1, -1));
  for (const f of ['v2/css/calendar.css', 'v2/js/logic/calendar.js', 'v2/js/screens/calendar.js', 'v2/js/ui/paper.js']) assert.ok(core.includes(f), f);
  for (const f of core) await access(new URL('../' + f, import.meta.url));
});
