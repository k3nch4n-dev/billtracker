// ปัดแถวไปทางขวาเพื่อจ่าย ใช้กับ <div class="swipe" data-swipe="ids"><div class="swipe-bg">..</div><div class="row">..</div></div>
const THRESHOLD = 96;

export function enableSwipe(root, onSwipe) {
  let st = null;

  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const wrap = e.target.closest('.swipe[data-swipe]');
    if (!wrap || !wrap.dataset.swipe || e.target.closest('button')) return;
    st = { wrap, row: wrap.querySelector('.row'), x: e.clientX, y: e.clientY, dx: 0, active: false, id: e.pointerId };
  });

  root.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } // เลื่อนขึ้นลง ไม่ใช่ปัด
      if (dx > 10 && Math.abs(dx) > Math.abs(dy)) {
        st.active = true;
        st.wrap.classList.add('dragging');
        try { st.wrap.setPointerCapture(e.pointerId); } catch { /* ไม่เป็นไร */ }
      } else return;
    }
    st.dx = Math.max(0, dx);
    st.row.style.transform = `translateX(${st.dx}px)`;
    st.wrap.classList.toggle('armed', st.dx >= THRESHOLD);
  });

  function end(e) {
    if (!st || (e && e.pointerId !== st.id)) return;
    const { wrap, row, dx, active } = st;
    st = null;
    if (!active) return;
    wrap.classList.remove('dragging', 'armed');
    row.style.transform = '';
    // กันไม่ให้การปล่อยนิ้วกลายเป็นการแตะลิงก์
    wrap.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
    if (dx >= THRESHOLD) onSwipe(wrap.dataset.swipe.split(','), wrap.dataset.name);
  }
  // ลิงก์ในแถวถูกลากเป็นลิงก์แทน ทำให้ปัดไม่ได้
  root.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest('.swipe')) e.preventDefault(); });
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
}
