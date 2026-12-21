// รหัสตั้งค่าซิงก์ สำหรับส่งไปอีกเครื่อง (เช่น แอปบนหน้าจอโฮมที่เพิ่งเพิ่มใหม่)
// รหัสมี token อยู่ข้างใน จึงไม่ใส่ใน query ของลิงก์ ใช้หลัง # ซึ่งไม่ถูกส่งไปที่เซิร์ฟเวอร์
const PREFIX = 'BT1-';

const toB64url = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(escape(atob(b + '='.repeat((4 - (b.length % 4)) % 4))));
};

export function encodeSetup(cfg) {
  const o = { o: cfg.owner, r: cfg.repo, t: cfg.token };
  if (cfg.expires) o.e = cfg.expires;
  return PREFIX + toB64url(JSON.stringify(o));
}

/** รับได้ทั้งรหัสเปล่าๆ และลิงก์ที่มี #setup=... คืนค่า cfg หรือ null ถ้าไม่ใช่รหัสที่ถูกต้อง */
export function decodeSetup(text) {
  if (!text) return null;
  const m = String(text).match(/BT1-([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const o = JSON.parse(fromB64url(m[1]));
    if (!o || typeof o.o !== 'string' || typeof o.r !== 'string' || typeof o.t !== 'string' || !o.o || !o.r || !o.t) return null;
    return { owner: o.o, repo: o.r, token: o.t, expires: typeof o.e === 'string' ? o.e : '' };
  } catch { return null; }
}

export const setupLink = (base, cfg) => base.split('#')[0] + '#setup=' + encodeSetup(cfg);
