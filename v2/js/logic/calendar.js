// บิลลงปฏิทิน: แต่ละบิลอยู่ที่วันครบกำหนดของรอบนี้วันเดียว (ยังไม่จ่ายและเลยมาเกิน 7 วันนับเป็นเดือนหน้า ตาม dueDays)
import { dueDays, effectiveDue, groupName } from './dates.js';
import { sum } from './money.js';
import { isExcluded } from './totals.js';

/** รวมบิลของวันเดียวกันเป็นแถวละกลุ่ม แยกแถวที่ไม่นับในยอดรวม และให้อยู่ท้าย */
function byGroup(items, groups) {
  const map = {};
  for (const item of items) {
    const excluded = isExcluded(item, groups);
    const key = (excluded ? 'x:' : 'n:') + groupName(item);
    (map[key] = map[key] || { key, group: groupName(item), excluded, items: [] }).items.push(item);
  }
  return Object.values(map).sort((a, b) => a.excluded - b.excluded || sum(b.items) - sum(a.items));
}

const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** จำนวนวันถึงวันครบกำหนด บิลที่จ่ายแล้วคิดจากวันที่จ่าย จะได้ไม่กระโดดไปเดือนหน้าเมื่อเลยกำหนดมาเกิน 7 วัน */
function dueOffset(item, groups, now) {
  const due = effectiveDue(item, groups);
  if (!item.paid || !item.paidAt) return dueDays(due, now);
  const at = new Date(item.paidAt);
  const d = dueDays(due, at);
  return d === null ? null : d + Math.round((dayStart(at) - dayStart(now)) / 864e5);
}

const monthIndex = (d) => d.getFullYear() * 12 + d.getMonth();

/** คืน { days:[{ offset, date, month, items, rows, paid }] เรียงตามวัน, undated, first, last, start } เดือนเป็นเลข ปี*12+เดือน */
export function calendar(items, groups = {}, now = new Date()) {
  const at = {}, none = [];
  for (const item of items) {
    if (!item.amount) continue;
    let d = dueOffset(item, groups, now);
    if (item.carry && !item.paid && (d === null || d > 0)) d = 0; // ค้างจากเดือนก่อน: ต้องจ่ายวันนี้
    if (d === null) none.push(item); else (at[d] = at[d] || []).push(item);
  }
  const days = Object.keys(at).map(Number).sort((a, b) => a - b).map((offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    return { offset, date, month: monthIndex(date), items: at[offset], rows: byGroup(at[offset], groups), paid: at[offset].every((i) => i.paid), carry: at[offset].some((i) => i.carry && !i.paid) };
  });
  const today = monthIndex(now);
  const months = [today, ...days.map((d) => d.month)];
  const next = days.find((d) => !d.paid);
  return { days, undated: { items: none, rows: byGroup(none, groups) }, first: Math.min(...months), last: Math.max(...months), start: next ? next.month : today };
}

/** ช่องของหนึ่งเดือน เริ่มวันจันทร์ มีวันของเดือนข้างเคียงให้เต็มสัปดาห์ */
export function monthGrid(index) {
  const y = Math.floor(index / 12), m = index % 12;
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const cells = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: cells }, (_, n) => new Date(y, m, 1 - lead + n));
}
