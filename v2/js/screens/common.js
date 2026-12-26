import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { hx } from '../ui/haptics.js';
import { isMasked, baht } from '../logic/money.js';
import { dueText } from '../logic/dates.js';

export function dueTag(days, dueDay) {
  return statusTag(dueText(days, dueDay));
}

export function statusTag(t) {
  if (!t) return '';
  return t.tone === 'ok' ? html`<span>${t.text}</span>` : html`<span class="status ${t.tone}">${t.text}</span>`;
}

export const groupHref = (name) => '#/group/' + encodeURIComponent(name);

const CHECK = raw(ICONS.check);

/** ยอดหลักของหน้า สตางค์ตัวเล็กกว่า */
export function money(n) {
  const [int, dec] = baht(n).split('.');
  return html`${int}${dec ? html`<small>.${dec}</small>` : ''}`;
}

/** ยอดตัวใหญ่ที่วิ่งไปหาค่าใหม่ได้ ย่อขนาดเมื่อเกินหลักแสน */
export function bigAmount(n) {
  return html`<div class="amount ${Math.abs(n) >= 1e6 ? 'is-long' : ''}" data-count="${n}">${money(n)}</div>`;
}

/**
 * ปุ่ม "จ่าย" (ids ที่ยังไม่จ่าย) หรือ ✓ (กดเพื่อยกเลิกจ่าย)
 * justPaid: ชุด id ที่เพิ่งกดจ่าย ใช้เล่นอนิเมชันวาด ✓ ครั้งเดียว
 */
export function payButton(ids, paidIds, name, justPaid = new Set()) {
  if (ids.length) return hx(html`<button type="button" class="pay" data-key="btn" data-action="pay" data-ids="${ids.join(',')}" data-name="${name}" aria-label="จ่าย ${name}">จ่าย</button>`, { key: 'pay' });
  const fresh = paidIds.some((id) => justPaid.has(id));
  return hx(html`<button type="button" class="pay done ${fresh ? 'just-paid' : ''}" data-key="btn" data-action="unpay" data-ids="${paidIds.join(',')}" data-name="${name}" aria-label="จ่ายแล้ว แตะเพื่อยกเลิก ${name}">${CHECK}</button>`, { key: 'pay' });
}

/** แถวที่ปัดขวาเพื่อจ่าย และปัดซ้ายเพื่อลบ (ถ้าให้ delId) wrapper อยู่ตลอดเพื่อให้ DOM คงที่ระหว่างจ่าย/ยกเลิก */
export function swipeRow(key, ids, name, rowHtml, delId = '') {
  return html`<div class="swipe" data-key="${key}" data-flip data-swipe="${ids.join(',')}" data-del="${delId}" data-name="${name}">${ids.length ? html`<div class="swipe-bg" data-key="bg" aria-hidden="true">✓ จ่าย</div>` : ''}${delId ? html`<div class="swipe-bg del" data-key="bg-del" aria-hidden="true">ลบ</div>` : ''}${rowHtml}</div>`;
}

/** ปุ่มรูปตา ซ่อน/แสดงยอดเงินทั้งแอป */
export function eyeButton(cls = 'is-float') {
  const m = isMasked();
  return html`<button type="button" class="icon-btn ${cls}" data-key="eye" data-action="toggle-amounts" aria-pressed="${m}" aria-label="${m ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}">${raw(m ? ICONS.eyeOff : ICONS.eye)}</button>`;
}
