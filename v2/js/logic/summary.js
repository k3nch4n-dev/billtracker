// ข้อมูลสำหรับรูปสรุปบิลของกลุ่ม (ฟังก์ชันล้วน ส่วนวาดอยู่ที่ ui/summary-image.js)
import { TH_MONTHS_SHORT, groupName, monthLabel, payDays, roundMonth } from './dates.js';
import { isZero } from './totals.js';
import { sum } from './money.js';

/** งวดผ่อนของรอบนี้ ไม่ใส่ถ้ายังไม่เริ่มผ่อน */
const term = (i) => (i.total && i.current > 0 ? { current: i.current, total: i.total, isLast: i.current >= i.total } : null);

const row = (i) => ({ name: i.name, amount: Number(i.amount) || 0, term: term(i) });

/**
 * สรุปบิลทั้งกลุ่มของรอบนี้ คืน null ถ้าไม่มีบิล
 * days: บิลที่ต้องจ่ายรวมตามวัน เรียงจากวันแรก วันที่เป็นวันจริง (ไม่ใช่ "อีกกี่วัน") เพราะรูปถูกเปิดดูทีหลัง
 */
export function buildSummary({ items, groups = {}, history = [] }, name, now = new Date()) {
  const list = items.filter((i) => groupName(i) === name);
  if (!list.length) return null;
  const unpaid = list.filter((i) => !i.paid && !isZero(i));
  const paid = list.filter((i) => i.paid);
  const byDay = new Map();
  for (const i of unpaid) {
    const d = payDays(i, groups, now);
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(i);
  }
  const days = [...byDay].sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity)).map(([d, its]) => {
    const at = d === null ? null : new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    return {
      label: at ? `${at.getDate()} ${TH_MONTHS_SHORT[at.getMonth()]}` : 'ไม่ระบุวัน',
      late: d !== null && d < 0,
      total: sum(its),
      rows: its.map(row),
    };
  });
  return {
    name,
    month: monthLabel(roundMonth(history, now)),
    logo: (groups[name] || {}).logo,
    left: sum(unpaid),
    count: unpaid.length,
    days,
    paid: { total: sum(paid), rows: paid.map(row) },
    later: list.filter(isZero).map(row),
  };
}

/** ชื่อไฟล์รูป ตัดอักขระที่ใช้ในชื่อไฟล์ไม่ได้ */
export const summaryFileName = (s) => `สรุปบิล-${s.name}-${s.month}.png`.replace(/[\\/:*?"<>|\s]+/g, '-');
