// แจ้งเตือนเข้าแอป (Web Push) แทน LINE
// - iPhone ต้องเปิดจากไอคอนบนหน้าจอโฮม (iOS 16.4 ขึ้นไป) ถึงจะมี PushManager
// - กุญแจสาธารณะอ่านจาก push-config.json ใน repo ข้อมูล (สร้างด้วย workflow "Create push keys")
// - เครื่องที่เปิดแจ้งเตือนจะถูกเขียนลง push-subscriptions.json ใน repo เดียวกัน ด้วย token ซิงก์ที่มีอยู่แล้ว
//   GitHub Actions ใน repo ข้อมูลอ่านไฟล์นี้แล้วส่งแจ้งเตือนตามเวลา
import { b64encode, b64decode, httpError } from './sync.js';

export const PUSH_FILE = 'push-subscriptions.json';
export const CONFIG_FILE = 'push-config.json';
const DEVICE_KEY = 'passbook_push_device_v1';

/** 'ok' ใช้ได้ | 'home-screen' ต้องเปิดจากไอคอนบนหน้าจอโฮม | 'unsupported' เบราว์เซอร์นี้ไม่รองรับ */
export function pushSupport(w = globalThis) {
  const nav = w.navigator || {};
  if ('PushManager' in w && 'Notification' in w && nav.serviceWorker) return 'ok';
  const ua = nav.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  return ios ? 'home-screen' : 'unsupported';
}

/** กุญแจ VAPID แบบ base64url เป็น Uint8Array สำหรับ pushManager.subscribe */
export function keyToBytes(b64url) {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const bin = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
export function bytesToKey(buf) {
  if (!buf) return '';
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** รวมเครื่องนี้เข้ารายชื่อ (แทนของเดิมที่ id หรือ endpoint ซ้ำ) */
export function upsertSub(file, entry) {
  const subs = ((file && file.subs) || []).filter((s) => s.id !== entry.id && s.endpoint !== entry.endpoint);
  return { subs: [...subs, entry] };
}
export function removeSub(file, id, endpoint) {
  return { subs: ((file && file.subs) || []).filter((s) => s.id !== id && (!endpoint || s.endpoint !== endpoint)) };
}

export function deviceLabel(ua = '') {
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua))) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'เครื่องอื่น';
}

export function createPush(store, { fetchImpl = (...a) => fetch(...a), onChange = () => {} } = {}) {
  const state = { support: 'unsupported', permission: 'default', subscribed: false, busy: false };
  const fileUrl = (x, f) => `https://api.github.com/repos/${x.owner}/${x.repo}/contents/${f}`;
  const headers = (x) => ({ Authorization: `Bearer ${x.token}`, Accept: 'application/vnd.github+json' });

  function deviceId() {
    let id = store.storage.getItem(DEVICE_KEY);
    if (!id) { id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); store.storage.setItem(DEVICE_KEY, id); }
    return id;
  }

  async function readFile(x, f) {
    const r = await fetchImpl(fileUrl(x, f), { headers: headers(x), cache: 'no-store' });
    if (r.status === 404) return { sha: null, json: null };
    if (!r.ok) throw httpError(r.status);
    const j = await r.json();
    let json = null;
    try { json = JSON.parse(b64decode(j.content.replace(/\n/g, ''))); } catch { json = null; }
    return { sha: j.sha, json };
  }

  /** แก้ไฟล์ใน repo: อ่านของล่าสุด แก้ แล้วเขียนกลับ ถ้าชนกันลองใหม่ */
  async function editFile(x, f, mutate, message) {
    for (let attempt = 0; ; attempt++) {
      const cur = await readFile(x, f);
      const body = { message, content: b64encode(JSON.stringify(mutate(cur.json), null, 2) + '\n') };
      if (cur.sha) body.sha = cur.sha;
      const r = await fetchImpl(fileUrl(x, f), { method: 'PUT', headers: { ...headers(x), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) return;
      if ((r.status === 409 || r.status === 422) && attempt < 2) continue;
      const j = await r.json().catch(() => ({}));
      throw httpError(r.status, j.message);
    }
  }

  async function registration() {
    return navigator.serviceWorker.ready;
  }

  async function refresh() {
    state.support = pushSupport();
    if (state.support === 'ok') {
      state.permission = Notification.permission;
      try {
        const reg = await registration();
        state.subscribed = !!(await reg.pushManager.getSubscription()) && state.permission === 'granted';
      } catch { state.subscribed = false; }
    }
    onChange(state);
    return state;
  }

  async function save(x, sub) {
    const j = sub.toJSON();
    const entry = { id: deviceId(), device: deviceLabel(navigator.userAgent), endpoint: j.endpoint, keys: j.keys, addedAt: Date.now(), testAt: Date.now() };
    await editFile(x, PUSH_FILE, (file) => upsertSub(file, entry), `push: เปิดแจ้งเตือน ${entry.device}`);
  }

  async function busy(fn) {
    state.busy = true; onChange(state);
    try { return await fn(); } finally { state.busy = false; await refresh(); }
  }

  /** ต้องเรียกจากการกดปุ่มโดยตรง (iPhone ขออนุญาตได้เฉพาะตอนผู้ใช้กด) */
  function enable() {
    const x = store.getSyncConfig();
    if (!x) return Promise.reject(new Error('ตั้งค่าซิงก์ GitHub ก่อน แอปใช้ที่เดียวกันในการส่งแจ้งเตือน'));
    const asked = Notification.requestPermission();
    return busy(async () => {
      const perm = await asked;
      if (perm !== 'granted') throw new Error(perm === 'denied' ? 'ไม่ได้รับอนุญาต เปิดได้ที่ การตั้งค่า iPhone > การแจ้งเตือน > BillTracker' : 'ยังไม่ได้กดอนุญาต');
      const cfg = await readFile(x, CONFIG_FILE);
      const publicKey = cfg.json && cfg.json.publicKey;
      if (!publicKey) throw new Error('ยังไม่ได้สร้างกุญแจแจ้งเตือนใน repo ข้อมูล (รัน "Create push keys" ก่อน)');
      const reg = await registration();
      let sub = await reg.pushManager.getSubscription();
      if (sub && bytesToKey(sub.options && sub.options.applicationServerKey) !== publicKey) { await sub.unsubscribe(); sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) });
      await save(x, sub);
    });
  }

  /** ขอข้อความทดสอบ: บันทึกเวลาลงไฟล์ แล้ว GitHub Actions ส่งกลับมา */
  function test() {
    const x = store.getSyncConfig();
    if (!x) return Promise.reject(new Error('ตั้งค่าซิงก์ GitHub ก่อน'));
    return busy(async () => {
      const sub = await (await registration()).pushManager.getSubscription();
      if (!sub) throw new Error('เครื่องนี้ยังไม่ได้เปิดแจ้งเตือน');
      await save(x, sub);
    });
  }

  function disable() {
    const x = store.getSyncConfig();
    return busy(async () => {
      const sub = await (await registration()).pushManager.getSubscription();
      const endpoint = sub && sub.endpoint;
      if (sub) await sub.unsubscribe();
      if (x) await editFile(x, PUSH_FILE, (file) => removeSub(file, deviceId(), endpoint), 'push: ปิดแจ้งเตือน');
    });
  }

  return { state, refresh, enable, test, disable };
}
