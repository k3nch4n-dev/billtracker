// ซิงก์กับไฟล์ data.json ใน repo GitHub (เช่น billtracker-data)
// ใช้ token ที่ผู้ใช้กรอกไว้ในเครื่อง (คีย์ gh_sync_cfg_v1 เดิม)

/**
 * ตัดสินใจว่าจะดึง ส่ง หรือต้องถามผู้ใช้
 * - syncedAt = เวลาแก้ไข (updatedAt) ของข้อมูลชุดที่ซิงก์สำเร็จครั้งล่าสุด
 * - ถ้าแก้ทั้งในเครื่องและบน GitHub หลังซิงก์ครั้งล่าสุด = 'conflict' ไม่ทับอัตโนมัติ
 * - ไม่รู้ syncedAt (เพิ่งเปลี่ยนมาเวอร์ชัน 2) ใช้กติกาเดิมของเวอร์ชัน 1
 */
export function decide({ local, remote, syncedAt, forcePull = false }) {
  const rTs = (remote && remote.updatedAt) || 0;
  const lTs = local.updatedAt || 0;
  const rHas = !!(remote && (remote.items || []).length);
  if (forcePull) return remote ? 'pull' : 'none';
  if (!remote) return local.items.length || lTs ? 'push' : 'none';
  const differs = rHas && JSON.stringify(remote.items) !== JSON.stringify(local.items);

  if (syncedAt) {
    const localChanged = lTs > syncedAt;
    const remoteChanged = rTs > syncedAt;
    if (localChanged && remoteChanged) return differs ? 'conflict' : 'push';
    if (remoteChanged) return 'pull';
    if (localChanged) return 'push';
    return 'none';
  }
  // กติกาเดิม (เวอร์ชัน 1)
  if (!lTs && local.items.length && differs) return 'conflict';
  if (!lTs && !local.items.length && rHas) return 'pull';
  if (rTs > lTs) return 'pull';
  if (lTs > rTs || (!lTs && local.items.length)) return 'push';
  return 'none';
}

export const b64encode = (s) => btoa(unescape(encodeURIComponent(s)));
export const b64decode = (s) => decodeURIComponent(escape(atob(s)));

export function httpError(status, msg) {
  const text = status === 401 ? 'token ไม่ถูกต้องหรือหมดอายุ'
    : status === 403 ? 'token ไม่มีสิทธิ์เขียน repo นี้ หรือเรียกบ่อยเกินไป'
    : status === 404 ? 'ไม่พบ repository ตรวจชื่อผู้ใช้และชื่อ repo'
    : status === 409 ? 'ข้อมูลบน GitHub เพิ่งเปลี่ยน กำลังลองใหม่'
    : (msg || 'GitHub ตอบกลับ ' + status);
  const e = new Error(text);
  e.status = status;
  return e;
}

/**
 * สร้างตัวซิงก์
 * askConflict(): Promise<'local'|'remote'|null> ให้หน้าจอถามผู้ใช้เมื่อข้อมูลชนกัน
 */
export function createSync(store, { fetchImpl = (...a) => fetch(...a), askConflict, onState = () => {} } = {}) {
  let timer = null, running = false, again = false;
  const status = { state: 'idle', message: '', at: null };
  const set = (state, message = '') => { Object.assign(status, { state, message, at: new Date() }); onState(status); };

  const url = (x) => `https://api.github.com/repos/${x.owner}/${x.repo}/contents/data.json`;
  const headers = (x) => ({ Authorization: `Bearer ${x.token}`, Accept: 'application/vnd.github+json' });

  function noteExpiry(res, x) {
    const h = res.headers.get('github-authentication-token-expiration');
    if (!h) return;
    const d = new Date(h.replace(' UTC', 'Z').replace(' ', 'T'));
    if (!isNaN(d)) store.setSyncConfig({ ...x, expires: d.toISOString().slice(0, 10) });
  }

  async function push(x, sha) {
    const body = { message: 'sync ' + new Date().toISOString(), content: b64encode(JSON.stringify(store.snapshot(), null, 2)) };
    if (sha) body.sha = sha;
    const r = await fetchImpl(url(x), { method: 'PUT', headers: { ...headers(x), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw httpError(r.status, j.message); }
    const j = await r.json().catch(() => ({}));
    store.setSyncedAt(store.state.updatedAt);
    return j.content && j.content.sha;
  }

  async function run(opts = {}) {
    const x = store.getSyncConfig();
    if (!x) { set('off'); return; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { set('offline'); return; }
    if (running) { again = true; return; }
    running = true;
    set('syncing');
    try {
      const res = await fetchImpl(url(x), { headers: headers(x), cache: 'no-store' });
      noteExpiry(res, x);
      let sha = null, remote = null;
      if (res.status === 200) {
        const j = await res.json();
        sha = j.sha;
        try { remote = JSON.parse(b64decode(j.content.replace(/\n/g, ''))); } catch { remote = null; }
      } else if (res.status !== 404) throw httpError(res.status);

      let mode = decide({ local: store.state, remote, syncedAt: store.getSyncedAt(), forcePull: opts.forcePull });
      if (mode === 'conflict') {
        const pick = askConflict ? await askConflict({ local: store.snapshot(), remote }) : null;
        if (!pick) { set('conflict', 'ข้อมูลในเครื่องกับบน GitHub ไม่ตรงกัน ยังไม่ได้เลือก'); return; }
        if (pick === 'local') { store.saveConflictBackup(remote); store.touch(); mode = 'push'; }
        else { store.saveConflictBackup(store.snapshot()); mode = 'pull'; }
      }
      if (mode === 'pull') {
        const needsPush = store.applyRemote(remote);
        store.setSyncedAt(store.state.updatedAt);
        if (needsPush) { store.touch(); await push(x, sha); }
      } else if (mode === 'push') {
        if (!store.state.updatedAt) store.touch();
        await push(x, sha);
      }
      set('ok');
    } catch (e) {
      if (e instanceof TypeError && typeof navigator !== 'undefined' && navigator.onLine === false) set('offline');
      else set('error', e instanceof TypeError ? 'เชื่อมต่อ GitHub ไม่ได้ ลองใหม่อีกครั้ง' : e.message);
      if (e.status === 409) setTimeout(() => run(), 2000);
    } finally {
      running = false;
      if (again) { again = false; schedule(); }
    }
  }

  function schedule(delay = 1500) { clearTimeout(timer); timer = setTimeout(() => run(), delay); }

  return { status, run, schedule };
}
