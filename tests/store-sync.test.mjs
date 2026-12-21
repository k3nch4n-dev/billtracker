import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, KEYS, deriveGroups } from '../v2/js/store.js';
import { decide, createSync } from '../v2/js/sync.js';
import { memoryStorage } from './helpers.mjs';

const v1 = () => memoryStorage({
  [KEYS.items]: JSON.stringify([{ id: 'i1', name: 'AIS', group: 'เน็ต', amount: 426.93, paid: false }]),
  [KEYS.history]: JSON.stringify([{ label: 'พฤศจิกายน 2569', total: 1, items: [] }]),
  [KEYS.updated]: '1000',
  [KEYS.finance]: JSON.stringify({ cash: 30000, cards: { 'บัตร KTC': { full: 6212, min: 620 } } }),
  [KEYS.sync]: JSON.stringify({ owner: 'o', repo: 'r', token: 't' }),
});

test('อ่านข้อมูลเวอร์ชัน 1 ได้ครบ และสำรองไว้ครั้งเดียว', () => {
  const s = v1();
  const before = s.dump();
  const store = createStore(s);
  assert.equal(store.state.items[0].name, 'AIS');
  assert.equal(store.state.history.length, 1);
  assert.equal(store.state.updatedAt, 1000);
  assert.equal(store.state.finance.cash, 30000);
  assert.equal(store.state.groups['บัตร KTC'].isCard, true);
  const backup = JSON.parse(s.getItem(KEYS.backup));
  assert.equal(backup.keys[KEYS.items], before[KEYS.items]);
  assert.equal(backup.keys[KEYS.sync], before[KEYS.sync]);
  store.update((st) => { st.items = []; });
  createStore(s);
  assert.equal(JSON.parse(s.getItem(KEYS.backup)).keys[KEYS.items], before[KEYS.items], 'ไม่สำรองทับรอบสอง');
});

test('update เขียนคีย์เดิม แอปเวอร์ชัน 1 อ่านต่อได้', () => {
  const s = v1();
  const store = createStore(s);
  store.update((st) => { st.items[0].paid = true; });
  assert.equal(JSON.parse(s.getItem(KEYS.items))[0].paid, true);
  assert.ok(Number(s.getItem(KEYS.updated)) > 1000);
});

test('deriveGroups ไม่ทับค่าที่ตั้งไว้แล้ว', () => {
  const g = deriveGroups({ A: { isCard: false } }, { cards: { A: { full: 1 }, B: { min: 0, full: 0 } } });
  assert.equal(g.A.isCard, false);
  assert.equal(g.B, undefined);
});

test('applyRemote: ไฟล์ไม่มี finance/groups เก็บของในเครื่องไว้และขอส่งกลับ', () => {
  const store = createStore(v1());
  const needsPush = store.applyRemote({ items: [{ id: 'x', name: 'ใหม่' }], history: [], updatedAt: 5000 });
  assert.equal(needsPush, true);
  assert.equal(store.state.items[0].name, 'ใหม่');
  assert.equal(store.state.finance.cash, 30000);
  assert.equal(store.state.groups['บัตร KTC'].isCard, true);
});

test('applyRemote: ใช้ finance/groups จากไฟล์เมื่อมี', () => {
  const store = createStore(v1());
  const needsPush = store.applyRemote({ items: [], history: [], updatedAt: 5, finance: { cash: 1 }, groups: { 'บัตร KTC': { due: 20, isCard: true } } });
  assert.equal(needsPush, false);
  assert.equal(store.state.finance.cash, 1);
  assert.deepEqual(store.state.finance.cards, {});
  assert.equal(store.state.groups['บัตร KTC'].due, 20);
});

test('snapshot มีรูปแบบเดิม + ช่องใหม่', () => {
  const snap = createStore(v1()).snapshot();
  assert.deepEqual(Object.keys(snap).sort(), ['finance', 'groups', 'history', 'items', 'updatedAt']);
});

const L = (updatedAt, items = [{ id: 1 }]) => ({ updatedAt, items });

test('decide: กติกาเดิมเมื่อยังไม่เคยซิงก์ด้วยเวอร์ชัน 2', () => {
  assert.equal(decide({ local: L(100), remote: L(200) }), 'pull');
  assert.equal(decide({ local: L(300), remote: L(200) }), 'push');
  assert.equal(decide({ local: L(0, []), remote: L(200) }), 'pull');
  assert.equal(decide({ local: L(0, [{ id: 9 }]), remote: L(200) }), 'conflict');
  assert.equal(decide({ local: L(100), remote: null }), 'push');
  assert.equal(decide({ local: L(100), remote: L(100) }), 'none');
});

test('decide: แก้ทั้งสองฝั่งหลังซิงก์ล่าสุด = ถาม ไม่ทับเอง', () => {
  assert.equal(decide({ local: L(300, [{ id: 1, paid: true }]), remote: L(200), syncedAt: 100 }), 'conflict');
  assert.equal(decide({ local: L(300), remote: L(200), syncedAt: 100 }), 'push', 'เนื้อหาเหมือนกัน ส่งได้เลย');
  assert.equal(decide({ local: L(100), remote: L(200), syncedAt: 100 }), 'pull');
  assert.equal(decide({ local: L(300), remote: L(100), syncedAt: 100 }), 'push');
  assert.equal(decide({ local: L(100), remote: L(100), syncedAt: 100 }), 'none');
  assert.equal(decide({ local: L(300), remote: L(100), syncedAt: 100, forcePull: true }), 'pull');
});

function fakeGitHub(initial) {
  let file = initial ? { sha: 's1', data: initial } : null;
  const puts = [];
  const enc = (o) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64');
  const fetchImpl = async (url, opts = {}) => {
    const res = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => body });
    if (opts.method === 'PUT') {
      const body = JSON.parse(opts.body);
      if (file && body.sha !== file.sha) return res(409, { message: 'sha' });
      const data = JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'));
      file = { sha: 's' + (puts.length + 2), data };
      puts.push(data);
      return res(200, { content: { sha: file.sha } });
    }
    return file ? res(200, { sha: file.sha, content: enc(file.data) }) : res(404, {});
  };
  return { fetchImpl, puts, get file() { return file; } };
}

globalThis.btoa ??= (s) => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ??= (s) => Buffer.from(s, 'base64').toString('binary');

test('sync: ดึงไฟล์ที่แอปเก่าเขียนทับ แล้วส่ง finance/groups กลับขึ้นไป', async () => {
  const gh = fakeGitHub({ items: [{ id: 'r', name: 'จาก LINE' }], history: [], updatedAt: 9000 });
  const store = createStore(v1());
  const sync = createSync(store, { fetchImpl: gh.fetchImpl });
  await sync.run();
  assert.equal(sync.status.state, 'ok', sync.status.message);
  assert.equal(store.state.items[0].name, 'จาก LINE');
  assert.equal(gh.puts.length, 1);
  assert.equal(gh.file.data.finance.cash, 30000);
  assert.equal(gh.file.data.items[0].name, 'จาก LINE');
  assert.equal(store.getSyncedAt(), store.state.updatedAt);
});

test('sync: ชนกันแล้วผู้ใช้เลือกของ GitHub เก็บของในเครื่องไว้ในสำรอง', async () => {
  const gh = fakeGitHub({ items: [{ id: 'r' }], history: [], updatedAt: 3000 });
  const s = v1();
  const store = createStore(s);
  store.setSyncedAt(500);
  store.update((st) => { st.items[0].paid = true; });
  const sync = createSync(store, { fetchImpl: gh.fetchImpl, askConflict: async () => 'remote' });
  await sync.run();
  assert.equal(store.state.items[0].id, 'r');
  const saved = JSON.parse(s.getItem(KEYS.conflict));
  assert.equal(saved.data.items[0].name, 'AIS');
});

test('sync: ชนกันแล้วยังไม่เลือก ไม่แตะอะไรเลย', async () => {
  const gh = fakeGitHub({ items: [{ id: 'r' }], history: [], updatedAt: 3000 });
  const store = createStore(v1());
  store.setSyncedAt(500);
  store.update((st) => { st.items[0].paid = true; });
  const sync = createSync(store, { fetchImpl: gh.fetchImpl, askConflict: async () => null });
  await sync.run();
  assert.equal(sync.status.state, 'conflict');
  assert.equal(store.state.items[0].name, 'AIS');
  assert.equal(gh.puts.length, 0);
});

test('sync: ไม่มีไฟล์บน GitHub สร้างใหม่', async () => {
  const gh = fakeGitHub(null);
  const store = createStore(v1());
  await createSync(store, { fetchImpl: gh.fetchImpl }).run();
  assert.equal(gh.file.data.items[0].name, 'AIS');
});
