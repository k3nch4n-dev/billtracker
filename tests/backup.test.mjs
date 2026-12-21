import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, parseBackup, describeBackup, backupFileName } from '../v2/js/logic/backup.js';

const state = { items: [{ id: 'a', name: 'AIS', amount: 1 }], history: [{ label: 'x' }], groups: { A: { due: 1 } }, finance: { cash: 5, cards: {} }, updatedAt: 9 };

test('สำรองแล้วกู้คืนได้ครบ และไม่มี token', () => {
  const b = makeBackup(state, new Date(2026, 11, 21));
  assert.equal(JSON.stringify(b).includes('token'), false);
  const { data } = parseBackup(JSON.stringify(b));
  assert.deepEqual(data, { items: state.items, history: state.history, groups: state.groups, finance: state.finance });
  assert.equal(describeBackup(data), 'บิล 1 รายการ, ประวัติ 1 เดือน, ตั้งค่ากลุ่ม 1 กลุ่ม, ตัวเลขการเงิน');
});

test('รับข้อความสำรองแบบแอปเดิม (array) และ data.json', () => {
  assert.deepEqual(parseBackup('[{"name":"x"}]').data, { items: [{ name: 'x' }] });
  assert.deepEqual(parseBackup('{"items":[{"name":"y"}],"history":[],"updatedAt":1}').data, { items: [{ name: 'y' }], history: [] });
});

test('ข้อความผิดรูปแบบ', () => {
  assert.ok(parseBackup('hello').error);
  assert.ok(parseBackup('{"a":1}').error);
  assert.ok(parseBackup('[1,2]').error);
});

test('ชื่อไฟล์', () => {
  assert.equal(backupFileName(new Date(2026, 0, 5)), 'billtracker-2026-01-05.json');
});
