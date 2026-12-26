import test from 'node:test';
import assert from 'node:assert/strict';
import { dayStatus, dueStatus, isCarried, isCharged, nextDueMonth, payDays } from '../v2/js/logic/dates.js';
import { dueSoon } from '../v2/js/logic/priority.js';
import { calendar } from '../v2/js/logic/calendar.js';

const now = new Date(2026, 11, 26);
const groups = { UOB: { isCard: true, due: 22 } };
const netflix = { id: 'n', name: 'Netflix', group: 'UOB', amount: 419, due: 15, dueMonth: '2026-12' };
const youtube = { ...netflix, id: 'y', name: 'YouTube', due: 26 };
const loan = { ...netflix, id: 'l', name: 'กดเงินสด', due: 27 };

test('ผ่านวันตัดแล้วขึ้นว่าตัดบัตรแล้ว ไม่ใช่เลยกำหนด', () => {
  assert.equal(dueStatus(netflix, groups, now).text, 'ตัดบัตรแล้ว');
  assert.equal(dueStatus(youtube, groups, now).text, 'ตัดบัตรวันนี้');
  assert.equal(dueStatus(loan, groups, now).text, 'พรุ่งนี้');
});

test('หัววันของวันนี้: ตัดบัตรวันนี้เฉพาะเมื่อทุกบิลตัดผ่านบัตร', () => {
  assert.equal(dayStatus([youtube], 0, null, groups, now).text, 'ตัดบัตรวันนี้');
  assert.equal(dayStatus([youtube, { id: 'z', due: 26 }], 0, null, groups, now).text, 'ครบกำหนดวันนี้');
  assert.equal(dayStatus([netflix], 0, 22, groups, new Date(2027, 0, 22)).text, 'ครบกำหนดวันนี้');
});

test('ไม่ใช่กลุ่มบัตรเครดิต ยังเลยกำหนดเหมือนเดิม', () => {
  assert.equal(dueStatus(netflix, { UOB: { due: 22 } }, now).text, 'เลยกำหนด 11 วัน');
  assert.equal(dueStatus(netflix, {}, now).tone, 'late');
});

test('ตัดบัตรแล้วต้องจ่ายในวันครบกำหนดของบัตรครั้งถัดไป เลยวันนั้นถึงจะเลยกำหนด', () => {
  assert.equal(payDays(netflix, groups, now), 27);
  assert.equal(dueStatus(netflix, groups, new Date(2027, 0, 22)).text, 'ตัดบัตรแล้ว');
  assert.equal(dueStatus(netflix, groups, new Date(2027, 0, 24)).text, 'เลยกำหนด 2 วัน');
});

test('หน้าหลัก: ไม่ขึ้นใกล้ครบกำหนดจนใกล้วันจ่ายบัตร แล้วรวมเป็นแถวของบัตร', () => {
  assert.deepEqual(dueSoon([netflix], groups, now), []);
  const [row, ...rest] = dueSoon([netflix, youtube, { ...netflix, id: 'k', due: null, dueMonth: '2027-01' }], groups, new Date(2027, 0, 20));
  assert.equal(rest.length, 0);
  assert.deepEqual([row.kind, row.days, row.items.length], ['group', 2, 3]);
});

test('กลุ่มยังไม่ตั้งวัน: ไม่เลยกำหนด และอยู่ที่วันตัดบัตรในปฏิทิน', () => {
  const g = { UOB: { isCard: true } };
  assert.equal(payDays(netflix, g, now), null);
  assert.deepEqual(dueSoon([netflix], g, now), []);
  const [d] = calendar([netflix], g, now).days;
  assert.deepEqual([d.offset, d.late], [-11, false]);
});

test('ปฏิทิน: ย้ายไปวันจ่ายบัตร และกดจ่ายแล้วไม่ย้ายกลับ', () => {
  const [d] = calendar([netflix], groups, now).days;
  assert.deepEqual([d.offset, d.late], [27, false]);
  const paid = { ...netflix, paid: true, paidAt: +now };
  assert.equal(calendar([paid], groups, now).days[0].offset, 27);
  assert.equal(isCharged({ ...loan, paid: true, paidAt: +now }, groups, new Date(2027, 0, 3)), false, 'จ่ายก่อนวันตัด');
});

test('ปิดรอบ: ยังไม่ถึงวันจ่ายบัตรไม่ใช่บิลค้าง และวันตัดเลื่อนทีละเดือน', () => {
  const carry = { ...netflix, carry: true };
  assert.equal(isCarried(carry, groups, now), false);
  assert.equal(isCarried(carry, groups, new Date(2027, 0, 23)), true);
  assert.equal(nextDueMonth({ ...netflix, paid: true, paidAt: +new Date(2027, 0, 22) }, groups, new Date(2027, 0, 25)), '2027-01');
});
