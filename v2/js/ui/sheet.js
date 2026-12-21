// sheet ด้านล่าง และ ask() ที่ใช้แทน confirm() ของเบราว์เซอร์
import { html } from './dom.js';
import { hide as hideToast } from './toast.js';

/** เปิด sheet ด้วย HTML ที่ให้มา คืนฟังก์ชันปิด */
export function openSheet(content, { onClose, label = '' } = {}) {
  hideToast();
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  if (label) sheet.setAttribute('aria-label', label);
  sheet.innerHTML = html`<div class="grab" aria-hidden="true"></div>${content}`.toString();
  document.body.append(scrim, sheet);
  const prevFocus = document.activeElement;
  requestAnimationFrame(() => {
    scrim.classList.add('open');
    sheet.classList.add('open');
    const first = sheet.querySelector('button, input, select, textarea');
    if (first) first.focus({ preventScroll: true });
  });

  let closed = false;
  function close(result) {
    if (closed) return;
    closed = true;
    scrim.classList.remove('open');
    sheet.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => { scrim.remove(); sheet.remove(); }, 320);
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    onClose && onClose(result);
  }
  const onKey = (e) => { if (e.key === 'Escape') close(null); };
  document.addEventListener('keydown', onKey);
  scrim.addEventListener('click', () => close(null));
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
