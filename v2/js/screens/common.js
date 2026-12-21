import { html } from '../ui/dom.js';
import { dueText } from '../logic/dates.js';

/** ตัวย่อกลุ่มสำหรับไอคอน เช่น "บัตร UOB One" → "UOB" */
export function initials(name) {
  const word = String(name).replace(/^บัตร\s*/, '').trim().split(/\s+/)[0] || name;
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(word)].map((s) => s.segment) : [...word];
  // อักษรละติน: ไม่เกิน 3 ตัว, อักษรไทย: ตัวแรกตัวเดียว (รวมสระ/วรรณยุกต์ที่ติดกัน)
  return /^[A-Za-z0-9]/.test(word) ? seg.slice(0, 3).join('').toUpperCase() : seg[0] || '';
}

export function dueTag(days, dueDay) {
  const t = dueText(days, dueDay);
  if (!t) return '';
  return t.tone === 'ok' ? html`<span>${t.text}</span>` : html`<span class="tag ${t.tone}">${t.text}</span>`;
}

export const groupHref = (name) => '#/group/' + encodeURIComponent(name);

/** แถบแจ้งว่าเวอร์ชันนี้ยังเป็นรุ่นทดสอบ */
export function previewNotice() {
  return html`<div class="notice info"><p>นี่คือเวอร์ชันใหม่ที่กำลังทดสอบ กดจ่ายและปิดรอบเดือนได้แล้ว ส่วนเพิ่มหรือแก้ไขบิลยังต้องใช้ <a href="../">แอปเดิม</a></p></div>`;
}

/** ปุ่ม "จ่าย" (ids ที่ยังไม่จ่าย) หรือ ✓ (กดเพื่อยกเลิกจ่าย) */
export function payButton(ids, paidIds, name) {
  if (ids.length) return html`<button type="button" class="pay" data-action="pay" data-ids="${ids.join(',')}" data-name="${name}" aria-label="จ่าย ${name}">จ่าย</button>`;
  return html`<button type="button" class="pay done" data-action="unpay" data-ids="${paidIds.join(',')}" data-name="${name}" aria-label="ยกเลิกจ่าย ${name}">✓</button>`;
}
