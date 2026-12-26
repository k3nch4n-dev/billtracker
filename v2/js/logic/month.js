// ปิดรอบเดือน (ฟังก์ชันล้วน ไม่แตะ localStorage)
import { nextDueMonth, roundMonth, monthKey } from './dates.js';
import { amountForTerm } from './installment.js';
import { sum } from './money.js';
import { countedItems, isExcluded, isZero } from './totals.js';

/** ดูก่อนว่าปิดรอบแล้วจะเกิดอะไรขึ้น ใช้แสดงใน sheet ยืนยัน */
export function previewClose(all) {
  const items = all.filter((i) => !isZero(i));
  const unpaid = items.filter((i) => !i.paid);
  const finishing = items.filter((i) => i.paid && i.total && (i.current || 0) + 1 > i.total);
  return {
    reset: items.length - unpaid.length - finishing.length,
    carried: unpaid.length,
    finishing: finishing.map((i) => i.name),
  };
}

/** บิล ฿0 ข้ามไปรอบถัดไป ถ้ายังไม่ถึงเดือนของบิลก็คงเดิม */
function rollZero(i, round) {
  i.carry = false;
  if (i.dueMonth > round) return i;
  const next = i.total && (i.current || 0) < i.total ? amountForTerm(i.plan, (i.current || 0) + 1, i.total) : null;
  if (next != null) { i.current = (i.current || 0) + 1; i.amount = next; }
  const [y, m] = round.split('-').map(Number);
  i.dueMonth = monthKey(new Date(y, m, 1));
  return i;
}

/**
 * ปิดรอบ: เก็บสรุปลงประวัติ (สูงสุด 24 เดือน), บิลที่ยังไม่จ่ายติดธง carry,
 * บิลผ่อนที่จ่ายแล้วขยับงวด และตัดออกเมื่อครบทุกงวด บิลที่จ่ายแล้ววันครบกำหนดเลื่อนไปเดือนถัดไป
 * บิล ฿0 ไม่ถือว่าค้างและไม่ลงประวัติ ถ้ามีแผนผ่อนให้เริ่มงวดถัดไปพร้อมยอดตามแผน
 * บิลในกลุ่มที่ไม่นับในยอดรวม เก็บลงประวัติพร้อมธง excluded แต่ไม่รวมใน total
 */
export function closeMonth(items, history, label, groups = {}, now = new Date()) {
  const total = sum(countedItems(items, groups));
  const entry = { label, total, items: items.filter((i) => !isZero(i)).map((i) => ({ name: i.name, group: i.group, amount: i.amount, paid: i.paid, ...(isExcluded(i, groups) ? { excluded: true } : {}) })) };
  let nextHistory = [...history, entry];
  if (nextHistory.length > 24) nextHistory = nextHistory.slice(-24);
  const finished = [];
  const nextItems = [];
  const round = monthKey(roundMonth(history, now));
  for (const src of items) {
    const i = { ...src };
    if (isZero(i)) { nextItems.push(rollZero(i, round)); continue; }
    if (!i.paid) { i.carry = true; nextItems.push(i); continue; }
    if (i.total) {
      i.current = (i.current || 0) + 1;
      if (i.current > i.total) { finished.push(i.name); continue; }
      // มีแผนผ่อนที่คำนวณไว้: งวดสุดท้ายใช้ยอดงวดสุดท้าย
      const next = amountForTerm(i.plan, i.current, i.total);
      if (next != null) i.amount = next;
    }
    const dueMonth = nextDueMonth(src, groups, now);
    if (dueMonth) i.dueMonth = dueMonth; else delete i.dueMonth;
    i.paid = false; i.carry = false;
    delete i.paidAt; delete i.cashTaken;
    nextItems.push(i);
  }
  return { items: nextItems, history: nextHistory, finished };
}
