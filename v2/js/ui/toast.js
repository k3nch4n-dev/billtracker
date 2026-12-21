// ข้อความแจ้งด้านล่าง มีปุ่ม "เลิกทำ" ได้
// เวลานับถอยหลังหยุดชั่วคราวเมื่อนิ้ว เมาส์ หรือโฟกัสอยู่บนข้อความ (WCAG 2.2.1)
let el, timer, endsAt = 0, remaining = 0;

function start(ms) {
  clearTimeout(timer);
  endsAt = Date.now() + ms;
  timer = setTimeout(hide, ms);
}
function pause() {
  if (!el || !el.classList.contains('show') || !endsAt) return;
  clearTimeout(timer);
  remaining = Math.max(endsAt - Date.now(), 0);
  endsAt = 0;
  el.classList.add('paused');
}
function resume() {
  if (!el || !el.classList.contains('show') || endsAt) return;
  if (el.contains(document.activeElement) || el.matches(':hover')) return;
  el.classList.remove('paused');
  start(Math.max(remaining, 1500));
}

export function toast(message, { action, onAction, duration = 3200 } = {}) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.addEventListener('pointerenter', pause);
    el.addEventListener('pointerleave', () => setTimeout(resume, 0));
    el.addEventListener('focusin', pause);
    el.addEventListener('focusout', () => setTimeout(resume, 0));
    document.body.append(el);
  }
  el.replaceChildren();
  el.classList.remove('paused');
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action;
    b.addEventListener('click', () => { hide(); onAction && onAction(); });
    el.append(b);
  }
  const bar = document.createElement('i');
  bar.className = 'timer';
  bar.setAttribute('aria-hidden', 'true');
  if (action) { el.style.setProperty('--undo-ms', duration + 'ms'); el.append(bar); }
  el.classList.remove('show');
  void el.offsetWidth; // เริ่มแถบนับเวลาใหม่ทุกครั้ง
  el.classList.add('show');
  start(duration);
}

export function hide() {
  if (!el) return;
  clearTimeout(timer);
  endsAt = 0;
  el.classList.remove('show', 'paused');
}
