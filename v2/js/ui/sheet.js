// sheet ด้านล่าง และ ask() ที่ใช้แทน confirm() ของเบราว์เซอร์
import { html, raw } from './dom.js';
import { ICONS } from './icons.js';
import { hide as hideToast } from './toast.js';
import { wrapButtons } from './haptics.js';

/* ล็อกหน้าข้างหลังไม่ให้เลื่อน: iPhone ไม่สนใจ overflow: hidden บน body จึงต้องตรึง body ไว้ แล้วคืนตำแหน่งเดิมตอนปิด */
let locks = 0, unlock = null;
function lockPage() {
  if (locks++) return;
  const y = window.scrollY, hash = location.hash;
  const bar = window.innerWidth - document.documentElement.clientWidth; // แถบเลื่อนบนคอมพิวเตอร์ กันหน้าขยับ
  Object.assign(document.body.style, { position: 'fixed', top: `-${y}px`, left: '0', right: `${bar}px` });
  unlock = () => {
    Object.assign(document.body.style, { position: '', top: '', left: '', right: '' });
    if (location.hash === hash) window.scrollTo(0, y);
  };
}
function unlockPage() {
  if (--locks === 0) unlock();
}

/** ให้ sheet อยู่เหนือแป้นพิมพ์เสมอ ไม่งั้นปุ่มด้านล่างถูกบังและเลื่อนไปไม่ถึง คืนฟังก์ชันเลิกติดตาม */
function followKeyboard(sheet) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  let lastHeight = vv.height;
  const fit = () => {
    if (vv.scale > 1.01) return; // กำลังซูมหน้าจอ ไม่ใช่แป้นพิมพ์
    const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    sheet.style.setProperty('--kb', `${covered}px`);
    sheet.style.setProperty('--view-h', `${vv.height}px`);
    const el = document.activeElement;
    if (vv.height < lastHeight && sheet.contains(el) && el.matches('input, textarea')) el.scrollIntoView({ block: 'nearest' });
    lastHeight = vv.height;
  };
  fit();
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
  return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); };
}

/** ลากส่วนหัวลงเพื่อปิด */
function dragToClose(sheet, head, close) {
  let st = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.target.closest('button') || window.innerWidth >= 960) return;
    st = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dy: 0 };
    head.setPointerCapture(e.pointerId);
    sheet.classList.add('dragging');
  });
  head.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    st.dy = Math.max(0, e.clientY - st.y);
    sheet.style.transform = `translateY(${st.dy}px)`;
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const { dy, t } = st;
    st = null;
    sheet.classList.remove('dragging');
    sheet.style.transform = '';
    const flick = dy > 30 && dy / Math.max(1, e.timeStamp - t) > 0.5;
    if (e.type === 'pointerup' && (dy > 100 || flick)) close(null);
  };
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);
}

/** เปิด sheet ด้วย HTML ที่ให้มา คืนฟังก์ชันปิด focus = selector ที่ให้โฟกัสตอนเปิด */
export function openSheet(content, { onClose, label = '', focus = '' } = {}) {
  hideToast();
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  if (label) sheet.setAttribute('aria-label', label);
  sheet.innerHTML = html`
    <div class="sheet-head"><div class="grab" aria-hidden="true"></div>
      <button type="button" class="icon-btn sheet-close" aria-label="ปิด">${raw(ICONS.close)}</button></div>
    <div class="sheet-body">${content}</div>`.toString();
  const head = sheet.querySelector('.sheet-head');
  const body = sheet.querySelector('.sheet-body');
  // หัวข้ออยู่กับที่คู่กับปุ่มปิด ส่วนเนื้อหาเลื่อนข้างใต้
  const title = body.querySelector('h2');
  if (title) head.querySelector('.sheet-close').before(title);
  wrapButtons(sheet, '.btn.primary, .btn.danger, .keypad button');
  document.body.append(scrim, sheet);
  lockPage();
  const unfollow = followKeyboard(sheet);
  // ให้โฟกัสวนอยู่ใน sheet: ซ่อนเนื้อหาข้างหลังจากคีย์บอร์ดและโปรแกรมอ่านหน้าจอ
  const app = document.getElementById('app');
  if (app) app.inert = true;
  const prevFocus = document.activeElement;
  requestAnimationFrame(() => {
    scrim.classList.add('open');
    sheet.classList.add('open');
    const first = (focus && sheet.querySelector(focus)) || body.querySelector('button, input, select, textarea') || head.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  });

  let closed = false;
  function close(result) {
    if (closed) return;
    closed = true;
    scrim.classList.remove('open');
    sheet.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    if (app && !document.querySelector('.sheet.open')) app.inert = false;
    unfollow();
    unlockPage();
    setTimeout(() => { scrim.remove(); sheet.remove(); }, 320);
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    onClose && onClose(result);
  }
  const onKey = (e) => {
    if (e.key === 'Escape') { close(null); return; }
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button, input, select, textarea, a[href], summary')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!sheet.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', onKey);
  scrim.addEventListener('click', () => close(null));
  head.querySelector('.sheet-close').addEventListener('click', () => close(null));
  dragToClose(sheet, head, close);
  return { sheet, close };
}

/**
 * ถามผู้ใช้ด้วย sheet แทน confirm()
 * actions: [{ id, label, style: 'primary'|'quiet'|'danger' }] ปุ่มสุดท้ายคือปุ่มหลัก
 * คืนค่า id ของปุ่มที่กด หรือ null ถ้าปิดทิ้ง
 */
export function ask({ title, body = '', actions }) {
  return new Promise((resolve) => {
    const { sheet, close } = openSheet(html`
      <h2>${title}</h2>
      ${body ? html`<p>${body}</p>` : ''}
      <div class="btnrow">
        ${actions.map((a) => html`<button type="button" class="btn ${a.style || 'quiet'}" data-ask="${a.id}">${a.label}</button>`)}
      </div>`, { onClose: (r) => resolve(r ?? null), label: title });
    sheet.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ask]');
      if (b) close(b.dataset.ask);
    });
  });
}
