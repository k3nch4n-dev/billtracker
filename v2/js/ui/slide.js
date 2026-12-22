// เลื่อนเพื่อจ่าย: ต้องลากจากปุ่มไปจนเกือบสุดทางแล้วปล่อย แตะเฉยๆ หรือปล่อยก่อนถึงจะไม่จ่าย
//
// การสั่นบน iPhone: สวิตช์ของ iOS ติดตามนิ้วที่ลากเองอยู่แล้ว และสั่นตอนนิ้วข้ามจุดกลางของสวิตช์
// จึงวางสวิตช์โปร่งใสที่กว้างกว่ารางไว้ใต้นิ้ว ให้จุดกลางของมันตรงกับจุดที่ถือว่าเลื่อนสุดพอดี
// ห้าม preventDefault ใน touch event ไม่งั้นสวิตช์จะไม่ติดตามนิ้ว
import { html, raw } from './dom.js';
import { ICONS } from './icons.js';
import { buzz } from './haptics.js';

const PAD = 6, THUMB = 76, ARM_AT = 0.86;

/** label = คำบนราง, name = ชื่อปุ่มสำหรับคีย์บอร์ดและโปรแกรมอ่านหน้าจอ */
export function slideHtml(label, name) {
  return html`<div class="slide" data-slide>
    <button type="button" class="slide-key sr-only">${name}</button>
    <span class="slide-fill" aria-hidden="true"></span>
    <span class="slide-text" aria-hidden="true">${label}</span>
    <span class="slide-thumb" aria-hidden="true">${raw(ICONS.arrow)}</span>
    ${raw('<input type="checkbox" switch class="slide-hx" tabindex="-1" aria-hidden="true">')}
  </div>`;
}

/** onDone ถูกเรียกครั้งเดียวเมื่อเลื่อนสำเร็จ */
export function wireSlide(el, { doneLabel, onDone }) {
  const sw = el.querySelector('.slide-hx');
  const thumb = el.querySelector('.slide-thumb');
  let st = null, done = false;
  const travel = () => el.clientWidth - PAD * 2 - THUMB;

  // วางสวิตช์ให้จุดกลางอยู่ที่ x (นับจากขอบซ้ายของราง) แต่รับนิ้วเฉพาะบริเวณปุ่มเลื่อน
  function placeSwitch(mid) {
    const w = travel() * 2.4, left = mid - w / 2;
    sw.style.width = `${w}px`;
    sw.style.left = `${left}px`;
    sw.style.clipPath = `inset(0 ${w + left - PAD - THUMB}px 0 ${-left}px)`;
  }
  function draw(dx) {
    const t = travel(), x = Math.min(t, Math.max(0, dx));
    el.style.setProperty('--x', `${x}px`);
    el.style.setProperty('--p', x / t);
    const armed = x >= t * ARM_AT;
    if (armed !== st.armed) { st.armed = armed; el.classList.toggle('armed', armed); buzz(); }
  }
  function reset() {
    el.classList.remove('dragging', 'armed');
    el.style.setProperty('--x', '0px');
    el.style.setProperty('--p', 0);
  }
  function finish() {
    if (done) return;
    done = true;
    reset();
    el.classList.add('is-done');
    el.querySelector('.slide-text').innerHTML = html`${raw(ICONS.check)}${doneLabel}`.toString();
    onDone();
  }
  function begin(clientX, id) {
    if (st || done) return false;
    st = { x: clientX, id, armed: false };
    el.classList.add('dragging');
    placeSwitch(clientX - el.getBoundingClientRect().left + travel() * ARM_AT);
    return true;
  }
  function end(ok) {
    if (!st) return;
    const { armed } = st;
    st = null;
    reset();
    placeSwitch(PAD + THUMB / 2 + travel() * ARM_AT);
    if (ok && armed) finish();
  }

  // นิ้ว: ใช้ touch event เพราะยังมาครบแม้สวิตช์กำลังติดตามนิ้วอยู่
  const touchOf = (e) => [...e.changedTouches].find((t) => st && t.identifier === st.id);
  el.addEventListener('touchstart', (e) => {
    if (e.target !== sw && !thumb.contains(e.target)) return;
    const t = e.changedTouches[0];
    begin(t.clientX, t.identifier);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => { const t = touchOf(e); if (t) draw(t.clientX - st.x); }, { passive: true });
  el.addEventListener('touchend', (e) => { if (touchOf(e)) end(true); }, { passive: true });
  el.addEventListener('touchcancel', (e) => { if (touchOf(e)) end(false); }, { passive: true });

  // เมาส์และปากกา
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || (e.target !== sw && !thumb.contains(e.target))) return;
    if (begin(e.clientX, 'p' + e.pointerId)) el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => { if (st && st.id === 'p' + e.pointerId) draw(e.clientX - st.x); });
  el.addEventListener('pointerup', (e) => { if (st && st.id === 'p' + e.pointerId) end(true); });
  el.addEventListener('pointercancel', (e) => { if (st && st.id === 'p' + e.pointerId) end(false); });

  sw.addEventListener('click', () => setTimeout(() => { sw.checked = false; }, 0));
  el.querySelector('.slide-key').addEventListener('click', finish);
  requestAnimationFrame(() => placeSwitch(PAD + THUMB / 2 + travel() * ARM_AT));
}
