import test from 'node:test';
import assert from 'node:assert/strict';
import { closeMonth, previewClose } from '../v2/js/logic/month.js';
import { dueSoon, groupSummaries } from '../v2/js/logic/priority.js';

const now = new Date(2026, 11, 26);
const history = [{ label: 'ธันวาคม 2569' }];
const loan = { id: 'l', name: 'loan', amount: 0, current: 0, total: 3, due: 5, plan: { principal: 300, type: 'zero', per: 100, last: 100 } };

test('ปิดรอบ: ฿0 ที่มีแผนผ่อนเริ่มงวด 1 เดือนถัดไป ไม่ติดค้าง ไม่ลงประวัติ', () => {
  const r = closeMonth([loan, { id: 'z', amount: 0, total: 3, current: 0 }, { id: 'n', amount: 5 }], history, 'มกราคม 2570', {}, now);
  const [l, z, n] = r.items;
  assert.deepEqual([l.current, l.amount, l.carry, l.dueMonth], [1, 100, false, '2027-02']);
  assert.deepEqual([z.current, z.amount, z.carry], [0, 0, false]);
  assert.equal(n.carry, true);
  assert.equal(r.history.at(-1).items.length, 1);
  assert.equal(previewClose([loan, { amount: 5 }]).carried, 1);
});

test('฿0 ที่เริ่มเดือนหลังจากรอบนี้ ยังไม่ขยับงวด', () => {
  const [l] = closeMonth([{ ...loan, dueMonth: '2027-03' }], history, 'x', {}, now).items;
  assert.deepEqual([l.current, l.amount, l.dueMonth], [0, 0, '2027-03']);
});

test('หน้าหลัก: ฿0 ไม่อยู่ในใกล้ครบกำหนด และไม่ขวางการจ่ายครบ', () => {
  const items = [{ ...loan, due: 28, group: 'G' }, { id: 'p', amount: 5, paid: true, group: 'G' }];
  assert.equal(dueSoon(items, {}, now).length, 0);
  const [g] = groupSummaries(items, {}, now);
  assert.deepEqual([g.allPaid, g.items.length], [true, 1]);
});
