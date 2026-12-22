// การสั่นเบาๆ ตอนกดปุ่มสำคัญ
// iPhone: Safari ไม่มี navigator.vibrate แต่สวิตช์ <input type="checkbox" switch> ของ iOS (17.4 ขึ้นไป) สั่นเองเมื่อถูกแตะ
// ตั้งแต่ iOS 26.5 ต้องเป็นการแตะโดนสวิตช์จริงๆ (สั่งคลิกจากโค้ดไม่สั่นแล้ว) จึงวางสวิตช์โปร่งใสทับปุ่ม แล้วส่งต่อการแตะไปที่ปุ่ม
// Android: ใช้ navigator.vibrate
// คอมพิวเตอร์: ไม่มีสวิตช์ทับ ปุ่มทำงานปกติ
import { html, raw } from './dom.js';

const SWITCH = '<input type="checkbox" switch class="hx" tabindex="-1" aria-hidden="true">';

/** ห่อปุ่มด้วยสวิตช์โปร่งใส ใช้ใน template ที่ render ซ้ำ (key ย้ายไปอยู่ที่ตัวห่อ) */
export function hx(inner, { cls = '', key = '' } = {}) {
  return html`<span class="hxw ${cls}" ${key ? raw(`data-key="${key}"`) : ''}>${inner}${raw(SWITCH)}</span>`;
}

/** ห่อปุ่มที่มีอยู่แล้วใน DOM (ใช้กับ sheet ที่ไม่ถูก render ซ้ำ) */
export function wrapButtons(root, selector) {
  for (const b of root.querySelectorAll(selector)) {
    if (b.parentElement.classList.contains('hxw')) continue;
    const w = document.createElement('span');
    w.className = 'hxw' + (b.closest('.btnrow') ? ' grow' : '');
    b.replaceWith(w);
    w.append(b);
    w.insertAdjacentHTML('beforeend', SWITCH);
  }
}

/** สั่นบน Android */
export function buzz() {
  if (navigator.vibrate) { try { navigator.vibrate(10); } catch { /* ไม่รองรับ */ } }
}

/** เรียกจากตัวจับคลิกหลัก: ถ้าแตะโดนสวิตช์ ส่งต่อไปที่ปุ่มจริง คืน true ถ้าจัดการแล้ว */
export function forwardHaptic(e) {
  const sw = e.target;
  if (!(sw instanceof HTMLInputElement) || !sw.classList.contains('hx')) return false;
  sw.checked = false;
  buzz();
  const target = sw.parentElement.firstElementChild;
  if (target && target !== sw && !target.disabled) target.click();
  return true;
}
