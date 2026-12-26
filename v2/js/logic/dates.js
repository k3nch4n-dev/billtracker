// วันที่และวันครบกำหนด
export const TH_MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
export const TH_MONTHS_SHORT = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];

export function monthLabel(d = new Date()) {
  return TH_MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
}

/** วันที่ 1 ของเดือนที่ปิดรอบล่าสุด จากป้ายในประวัติ เช่น 'ธันวาคม 2569' คืน null ถ้าอ่านไม่ได้ */
function closedMonth(history) {
  const m = /^(\S+) (\d{4})$/.exec((history.at(-1) || {}).label || '');
  const i = m ? TH_MONTHS.indexOf(m[1]) : -1;
  return i < 0 ? null : new Date(m[2] - 543, i, 1);
}

/**
 * เดือนของรอบที่เปิดอยู่ (วันที่ 1) = เดือนถัดจากรอบที่ปิดล่าสุด จึงปิดก่อนหรือหลังสิ้นเดือนก็ได้
 * ไม่เคยปิดรอบ หรือไม่ได้ปิดมาเกินหนึ่งเดือน ใช้เดือนนี้
 */
export function roundMonth(history = [], now = new Date()) {
  const last = closedMonth(history);
  const next = last && new Date(last.getFullYear(), last.getMonth() + 1, 1);
  return next && next >= new Date(now.getFullYear(), now.getMonth() - 1, 1) ? next : new Date(now.getFullYear(), now.getMonth(), 1);
}

export const groupName = (item) => item.group || 'ทั่วไป';

/** วันครบกำหนดของบิล: ของบิลเองก่อน ไม่มีก็ใช้ของกลุ่ม */
export function effectiveDue(item, groups = {}) {
  return item.due || (groups[groupName(item)] || {}).due || null;
}

/**
 * จำนวนวันจากวันนี้ถึงวันครบกำหนด (ติดลบ = เลยกำหนด)
 * เลยกำหนดเกิน 7 วันถือว่าเป็นของรอบเดือนหน้า เหมือนแอปเดิม
 */
export function dueDays(dueDay, now = new Date()) {
  if (!dueDay) return null;
  const y = now.getFullYear(), m = now.getMonth();
  const today = new Date(y, m, now.getDate());
  const at = (mm) => new Date(y, mm, Math.min(dueDay, new Date(y, mm + 1, 0).getDate()));
  let d = Math.round((at(m) - today) / 864e5);
  if (d < -7) d = Math.round((at(m + 1) - today) / 864e5);
  return d;
}

const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const pad = (n) => String(n).padStart(2, '0');

/** วันที่ dueDay ของเดือน 'YYYY-MM' (เดือนที่วันไม่ถึงใช้วันสุดท้าย) คืน null ถ้าเดือนไม่ถูกรูปแบบ */
function dateIn(dueDay, month) {
  const m = /^(\d{4})-(\d{2})$/.exec(month || '');
  if (!m) return null;
  return new Date(+m[1], m[2] - 1, Math.min(dueDay, new Date(+m[1], +m[2], 0).getDate()));
}

export const monthKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1);
export const dateKey = (d) => monthKey(d) + '-' + pad(d.getDate());

/**
 * จำนวนวันถึงวันครบกำหนดของบิลในรอบนี้
 * dueMonth ('YYYY-MM') บอกว่าเป็นวันของเดือนไหน จึงไม่ต้องเดา ถ้าไม่มีใช้การเดาของ dueDays
 * บิลที่จ่ายแล้วเดาจากวันที่จ่าย จะได้ไม่กระโดดไปเดือนหน้าเมื่อเลยกำหนดมาเกิน 7 วัน
 */
export function itemDueDays(item, groups = {}, now = new Date()) {
  const due = effectiveDue(item, groups);
  if (!due) return null;
  const exact = dateIn(due, item.dueMonth);
  if (exact) return Math.round((exact - dayStart(now)) / 864e5);
  if (!item.paid || !item.paidAt) return dueDays(due, now);
  const at = new Date(item.paidAt);
  return dueDays(due, at) + Math.round((dayStart(at) - dayStart(now)) / 864e5);
}

/** ใบแจ้งหนี้บัตรครบกำหนดหลังตัดรอบราว 15 วันขึ้นไป */
const CARD_GAP = 15;

/** บิลที่ตัดผ่านบัตร: อยู่ในกลุ่มบัตรเครดิตและมีวันของตัวเอง วันนั้นคือวันตัดบัตร ส่วนวันที่ต้องจ่ายจริงคือวันของกลุ่ม */
const onCard = (item, groups) => !!item.due && !!(groups[groupName(item)] || {}).isCard;

/** ตัดบัตรไปแล้ว (ผ่านวันตัดแล้ว) บิลที่จ่ายแล้วดูจากวันที่จ่าย จะได้ไม่ย้ายวันเมื่อกดจ่าย */
export function isCharged(item, groups = {}, now = new Date()) {
  if (!onCard(item, groups)) return false;
  const at = item.paid && item.paidAt ? Math.round((dayStart(new Date(item.paidAt)) - dayStart(now)) / 864e5) : 0;
  return itemDueDays(item, groups, now) < at;
}

/** วันที่ต้องจ่ายจริง: ของกลุ่มถ้าตัดบัตรแล้ว ไม่งั้นของบิล */
export function payDue(item, groups = {}, now = new Date()) {
  return isCharged(item, groups, now) ? groups[groupName(item)].due || null : effectiveDue(item, groups);
}

/**
 * จำนวนวันถึงวันที่ต้องจ่ายจริง ต่างจาก itemDueDays เฉพาะบิลที่ตัดบัตรแล้ว
 * ซึ่งต้องจ่ายในวันครบกำหนดของบัตรครั้งแรกหลังวันตัด คืน null ถ้ากลุ่มยังไม่ตั้งวัน
 */
export function payDays(item, groups = {}, now = new Date()) {
  const charge = itemDueDays(item, groups, now);
  if (!isCharged(item, groups, now)) return charge;
  const due = payDue(item, groups, now);
  if (!due) return null;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() + charge + CARD_GAP);
  let d = dateIn(due, monthKey(from));
  if (d < from) d = dateIn(due, monthKey(new Date(from.getFullYear(), from.getMonth() + 1, 1)));
  return Math.round((d - dayStart(now)) / 864e5);
}

/** ค้างจากเดือนก่อนจริงไหม: ปิดรอบไปแล้วแต่ยังไม่ถึงวันครบกำหนดที่ระบุเดือนไว้ ไม่ถือว่าค้าง */
export function isCarried(item, groups = {}, now = new Date()) {
  if (!item.carry || item.paid) return false;
  const d = payDays(item, groups, now);
  return !(dateIn(1, item.dueMonth) && d !== null && d >= 0);
}

/**
 * บิลเก่าที่ยังไม่มี dueMonth และปิดรอบไปแล้ว: ถ้าเดาได้วันก่อนเริ่มรอบนี้ แปลว่าเป็นของรอบที่จ่ายไปแล้ว ให้ใช้เดือนของรอบนี้
 * แก้ในบิลเลย หน้าจอทุกหน้าจะได้เห็นวันเดียวกัน
 */
export function fillDueMonth({ items, groups, history }, now = new Date()) {
  if (!closedMonth(history)) return;
  const round = roundMonth(history, now);
  for (const i of items) {
    if (i.paid || i.carry || i.dueMonth) continue;
    const d = itemDueDate(i, groups, now);
    if (d && d < round) i.dueMonth = monthKey(round);
  }
}

/** วันครบกำหนดของรอบนี้ เป็น Date หรือ null */
export function itemDueDate(item, groups = {}, now = new Date()) {
  const d = itemDueDays(item, groups, now);
  return d === null ? null : new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
}

/** เดือนครบกำหนดของรอบถัดไป หลังปิดรอบบิลที่จ่ายแล้ว */
export function nextDueMonth(item, groups = {}, now = new Date()) {
  const due = effectiveDue(item, groups);
  if (!due) return undefined;
  const cur = itemDueDate(item, groups, now);
  let [y, m] = [cur.getFullYear(), cur.getMonth() + 1];
  // ไม่รู้เดือนแน่ชัดและดูเหมือนจ่ายก่อนเกิน 20 วัน: น่าจะเป็นการจ่ายช้าของเดือนก่อนหน้า
  if (!dateIn(1, item.dueMonth) && cur - dayStart(item.paidAt ? new Date(item.paidAt) : now) > 20 * 864e5) m--;
  // ค้างมาหลายเดือนแล้วเพิ่งจ่าย: ข้ามไปรอบที่ยังไม่ผ่านไปเกิน 7 วัน
  // บิลที่ตัดบัตรดูจากวันจ่ายบัตร จะได้ไม่ข้ามเดือนที่ตัดไปแล้วแต่ยังไม่ถึงวันจ่าย
  const late = (month) => {
    const next = { ...item, paid: false, dueMonth: month };
    return -(payDays(next, groups, now) ?? itemDueDays(next, groups, now));
  };
  while (late(monthKey(new Date(y, m, 1))) > 7) m++;
  return monthKey(new Date(y, m, 1));
}

/** ข้อความสั้นๆ บอกสถานะวันครบกำหนด */
export function dueText(days, dueDay) {
  if (days === null || days === undefined) return null;
  if (days < 0) return { tone: 'late', text: 'เลยกำหนด ' + (-days) + ' วัน' };
  if (days === 0) return { tone: 'soon', text: 'ครบกำหนดวันนี้' };
  if (days === 1) return { tone: 'soon', text: 'พรุ่งนี้' };
  if (days <= 3) return { tone: 'soon', text: 'อีก ' + days + ' วัน' };
  return { tone: 'ok', text: 'อีก ' + days + ' วัน · วันที่ ' + dueDay };
}

const CHARGE_TODAY = { tone: 'ok', text: 'ตัดบัตรวันนี้' };

/** สถานะของวันที่บิลชุดนี้ต้องจ่าย: ถ้าวันนี้มีแต่บิลที่จะตัดผ่านบัตร บอกว่าตัดบัตรวันนี้ */
export function dayStatus(items, days, dueDay, groups = {}, now = new Date()) {
  if (days === 0 && items.every((i) => onCard(i, groups) && !isCharged(i, groups, now))) return CHARGE_TODAY;
  return dueText(days, dueDay);
}

/** สถานะของบิลที่ยังไม่จ่าย: เหมือน dueText แต่บิลที่ตัดผ่านบัตรบอกว่าตัดบัตรแล้ว จนกว่าจะเลยกำหนดของบัตร */
export function dueStatus(item, groups = {}, now = new Date()) {
  const days = payDays(item, groups, now);
  if (isCharged(item, groups, now) && !(days < 0)) return { tone: 'ok', text: 'ตัดบัตรแล้ว' };
  return dayStatus([item], days, payDue(item, groups, now), groups, now);
}
