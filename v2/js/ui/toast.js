// ข้อความแจ้งด้านล่าง มีปุ่ม "เลิกทำ" ได้
let el, timer;

export function toast(message, { action, onAction, duration = 3200 } = {}) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  el.replaceChildren();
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
  clearTimeout(timer);
  timer = setTimeout(hide, duration);
}

export function hide() { if (el) el.classList.remove('show'); }
