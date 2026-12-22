// อัปเดต DOM เฉพาะส่วนที่เปลี่ยน แทนการแทนที่ทั้งหน้า
// ทำให้โฟกัสไม่หาย, CSS transition ทำงานได้ และแถวที่ย้ายที่ (data-key) เลื่อนไปให้เห็นทาง

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function sameKind(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  return a.nodeName === b.nodeName && (a.dataset.key || '') === (b.dataset.key || '');
}

function syncAttrs(from, to) {
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
}

function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  syncAttrs(from, to);
  morphChildren(from, to);
}

function morphChildren(fromParent, toParent) {
  const keyed = new Map();
  for (const c of fromParent.childNodes) if (c.nodeType === 1 && c.dataset.key) keyed.set(c.dataset.key, c);
  let cursor = fromParent.firstChild;
  for (const next of [...toParent.childNodes]) {
    let match = null;
    if (next.nodeType === 1 && next.dataset.key) {
      match = keyed.get(next.dataset.key) || null;
    } else if (cursor && sameKind(cursor, next) && !(cursor.nodeType === 1 && cursor.dataset.key)) {
      match = cursor;
    }
    if (match) {
      if (match !== cursor) fromParent.insertBefore(match, cursor);
      else cursor = cursor.nextSibling;
      keyed.delete(next.dataset && next.dataset.key);
      morphNode(match, next);
    } else {
      fromParent.insertBefore(next, cursor);
    }
  }
  while (cursor) { const n = cursor.nextSibling; cursor.remove(); cursor = n; }
}

/** แทนเนื้อหาของ root ด้วย html ใหม่ โดยแก้เฉพาะที่ต่าง และเลื่อนแถว [data-flip] ไปตำแหน่งใหม่แบบนุ่มนวล */
export function morph(root, htmlString) {
  const tpl = document.createElement('template');
  tpl.innerHTML = htmlString;
  const animate = !reducedMotion() && root.firstChild;
  const before = new Map();
  if (animate) for (const el of root.querySelectorAll('[data-flip][data-key]')) before.set(el.dataset.key, el.getBoundingClientRect().top);
  const active = document.activeElement;
  morphChildren(root, tpl.content);
  // การย้ายแถวทำให้เบราว์เซอร์ทิ้งโฟกัส คืนให้ปุ่มเดิม
  if (active && active !== document.body && active.isConnected && document.activeElement !== active) active.focus({ preventScroll: true });
  if (!animate) return;
  for (const el of root.querySelectorAll('[data-flip][data-key]')) {
    const top = before.get(el.dataset.key);
    if (top === undefined) continue;
    const dy = top - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 2) continue;
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
}

/** ตัวเลขเงินค่อยๆ เปลี่ยนไปหาค่าใหม่ ใช้กับ element ที่มี data-count, format คืน HTML ที่ปลอดภัยแล้ว */
export function tweenCounts(root, format) {
  for (const el of root.querySelectorAll('[data-count]')) {
    const to = Number(el.dataset.count);
    const from = el._shown;
    el._shown = to;
    if (from === undefined || from === to || reducedMotion()) { el.innerHTML = format(to); continue; }
    const start = performance.now(), dur = 500;
    cancelAnimationFrame(el._raf);
    el.innerHTML = format(from);
    const step = (t) => {
      const k = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.innerHTML = format(from + (to - from) * e);
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }
}
