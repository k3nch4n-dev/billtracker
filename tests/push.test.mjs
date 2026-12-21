import test from 'node:test';
import assert from 'node:assert/strict';
import { upsertSub, removeSub, keyToBytes, bytesToKey, deviceLabel, pushSupport } from '../v2/js/push.js';

test('upsertSub แทนเครื่องเดิมด้วย id หรือ endpoint เดียวกัน', () => {
  const a = { id: 'd1', endpoint: 'https://e/1' };
  const b = { id: 'd2', endpoint: 'https://e/2' };
  let f = upsertSub(null, a);
  f = upsertSub(f, b);
  f = upsertSub(f, { id: 'd1', endpoint: 'https://e/3' });
  assert.deepEqual(f.subs.map((s) => s.endpoint), ['https://e/2', 'https://e/3']);
  f = upsertSub(f, { id: 'd9', endpoint: 'https://e/2' });
  assert.deepEqual(f.subs.map((s) => s.id), ['d1', 'd9']);
});

test('removeSub ลบเฉพาะเครื่องนี้', () => {
  const f = { subs: [{ id: 'd1', endpoint: 'x' }, { id: 'd2', endpoint: 'y' }] };
  assert.deepEqual(removeSub(f, 'd1', 'x').subs, [{ id: 'd2', endpoint: 'y' }]);
  assert.deepEqual(removeSub(null, 'd1').subs, []);
});

test('แปลงกุญแจ base64url ไปกลับ', () => {
  const k = 'BOeWmyOOa7IbrNgmZ7KKAjdlR0D633_ycJ0Uabu2ClFqYYnbUzlHJczXu9KgrxIjc699GEDBQ9zjIrAMp93Ai54';
  const bytes = keyToBytes(k);
  assert.equal(bytes.length, 65);
  assert.equal(bytesToKey(bytes.buffer), k);
});

test('ชื่อเครื่องและการรองรับ', () => {
  assert.equal(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'iPhone');
  const iphoneSafari = { navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Line/14', serviceWorker: {} } };
  assert.equal(pushSupport(iphoneSafari), 'home-screen');
  assert.equal(pushSupport({ navigator: { userAgent: 'Linux', serviceWorker: {} } }), 'unsupported');
  assert.equal(pushSupport({ PushManager: 1, Notification: 1, navigator: { serviceWorker: {} } }), 'ok');
});
