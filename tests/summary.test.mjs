import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary, summaryFileName } from '../v2/js/logic/summary.js';
import { baht, realBaht, setMasked } from '../v2/js/logic/money.js';
import * as group from '../v2/js/screens/group.js';

const NOW = new Date(2026, 11, 30, 9);
const G = 'ของเพื่อน';
const state = () => ({
  groups: { [G]: { excluded: true, logo: 'icon:person' } },
  history: [{ label: 'ธันวาคม 2569', items: [] }],
  finance: {},
  items: [
    { id: 'a', name: 'iPad', group: G, amount: 700.5, due: 9, current: 2, total: 36 },
    { id: 'b', name: 'บัตร', group: G, amount: 500, due: 1, current: 10, total: 10 },
    { id: 'c', name: 'เงินสด', group: G, amount: 100, due: 1 },
    { id: 'd', name: 'Proud', group: G, amount: 3000, due: 22, paid: true, paidAt: +new Date(2026, 11, 22) },
    { id: 'e', name: 'ยังไม่เริ่ม', group: G, amount: 0, due: 5, current: 0, total: 24 },
    { id: 'f', name: 'ไม่มีวัน', group: G, amount: 50 },
    { id: 'x', name: 'ของเรา', group: 'บ้าน', amount: 9999, due: 1 },
  ],
});

test('buildSummary: รวมเฉพาะบิลของกลุ่มที่ยังต้องจ่าย แยกตามวันจริง', () => {
  const s = buildSummary(state(), G, NOW);
  assert.equal(s.month, 'มกราคม 2570');
  assert.equal(s.left, 1350.5);
  assert.equal(s.count, 4);
  assert.deepEqual(s.days.map((d) => [d.label, d.total, d.rows.length]), [['1 ม.ค.', 600, 2], ['9 ม.ค.', 700.5, 1], ['ไม่ระบุวัน', 50, 1]]);
  assert.deepEqual(s.days[0].rows[0].term, { current: 10, total: 10, isLast: true });
  assert.deepEqual(s.paid.rows.map((r) => r.name), ['Proud']);
  assert.deepEqual(s.later, [{ name: 'ยังไม่เริ่ม', amount: 0, term: null }]);
  // ทุกบิลของกลุ่มอยู่ในรูป
  assert.equal(s.days.flatMap((d) => d.rows).length + s.paid.rows.length + s.later.length, 6);
});

test('buildSummary: เลยกำหนด และกลุ่มว่าง', () => {
  const st = state();
  st.items = [{ id: 'z', name: 'ช้า', group: G, amount: 10, due: 28, dueMonth: '2026-12' }];
  assert.deepEqual(buildSummary(st, G, NOW).days.map((d) => [d.label, d.late]), [['28 ธ.ค.', true]]);
  assert.equal(buildSummary(st, 'ไม่มี', NOW), null);
});

test('ชื่อไฟล์ และยอดจริงแม้ซ่อนยอดอยู่', () => {
  assert.equal(summaryFileName({ name: 'a/b c', month: 'มกราคม 2570' }), 'สรุปบิล-a-b-c-มกราคม-2570.png');
  setMasked(true);
  assert.equal(realBaht(1234.5), '฿1,234.50');
  assert.equal(baht(1), '฿••••');
  setMasked(false);
});

test('ปุ่มเซฟรูปขึ้นเฉพาะกลุ่มที่ไม่นับในยอดรวม', () => {
  const store = { state: state() };
  assert.match(String(group.render({ store }, G)), /data-action="summary-image"/);
  assert.doesNotMatch(String(group.render({ store }, 'บ้าน')), /summary-image/);
});
