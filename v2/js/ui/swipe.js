// ปัดแถว: ขวา = จ่าย, ซ้าย = ลบ
// <div class="swipe" data-swipe="ids" data-del="id"><div class="swipe-bg">..</div><div class="swipe-bg del">..</div><div class="row">..</div></div>
const THRESHOLD = 96;

export function enableSwipe(root, { onPay, onDelete }) {
  let st = null;

  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const wrap = e.target.closest('.swipe');
    // ปุ่มจ่ายกดได้ตามปกติ ส่วนชื่อบิล (ปุ่มแก้ไข) ใช้ปัดได้
    if (!wrap || (!wrap.dataset.swipe && !wrap.dataset.del) || e.target.closest('.pay, .hxw')) return;
    st = { wrap, row: wrap.querySelector('.row'), x: e.clientX, y: e.clientY, dx: 0, dir: 0, id: e.pointerId };
  });

  root.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.dir) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } // เลื่อนขึ้นลง ไม่ใช่ปัด
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        const dir = dx > 0 ? 1 : -1;
        if ((dir > 0 && !st.wrap.dataset.swipe) || (dir < 0 && !st.wrap.dataset.del)) { st = null; return; }
        st.dir = dir;
        st.wrap.classList.add('dragging', dir > 0 ? 'to-pay' : 'to-del');
        try { st.wrap.setPointerCapture(e.pointerId); } catch { /* ไม่เป็นไร */ }
      } else return;
    }
    st.dx = st.dir > 0 ? Math.max(0, dx) : Math.min(0, dx);
    st.row.style.transform = `translateX(${st.dx}px)`;
    st.wrap.classList.toggle('armed', Math.abs(st.dx) >= THRESHOLD);
  });

  function end(e) {
    if (!st || (e && e.pointerId !== st.id)) return;
    const { wrap, row, dx, dir } = st;
    st = null;
    if (!dir) return;
    wrap.classList.remove('dragging', 'armed', 'to-pay', 'to-del');
    row.style.transform = '';
    // กันไม่ให้การปล่อยนิ้วกลายเป็นการแตะลิงก์หรือเปิดฟอร์มแก้ไข
    wrap.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
    if (Math.abs(dx) < THRESHOLD) return;
    if (dir > 0) onPay(wrap.dataset.swipe.split(','), wrap.dataset.name);
    else onDelete(wrap.dataset.del);
  }
  // ลิงก์ในแถวถูกลากเป็นลิงก์แทน ทำให้ปัดไม่ได้
  root.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest('.swipe')) e.preventDefault(); });
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
}
