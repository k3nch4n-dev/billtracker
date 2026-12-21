// คำนวณยอดผ่อน และความคืบหน้าของงวดผ่อน (ฟังก์ชันล้วน)
// เป็นยอดประมาณ แต่ละธนาคารปัดเศษต่างกันได้ไม่กี่สตางค์ ผู้ใช้แก้ยอดเองได้เสมอ
import { TH_MONTHS_SHORT } from './dates.js';

export const PLAN_TYPES = {
  zero: 'ไม่มีดอกเบี้ย (0%)',
  flat: 'ดอกเบี้ยคงที่ต่อเดือน',
  effective: 'ลดต้นลดดอก ต่อปี',
};

const floor2 = (n) => Math.floor(Math.round(n * 1000) / 10) / 100;
const round2 = (n) => Math.round(n * 100) / 100;

/**
 * คำนวณยอดต่องวด
 * zero: ยอดเต็ม / งวด ปัดลง งวดสุดท้ายรับเศษ (แบบที่บัตรส่วนใหญ่ทำ)
 * flat: ดอกเบี้ยคิดจากยอดเต็มทุกเดือน (rate = % ต่อเดือน)
 * effective: ผ่อนแบบลดต้นลดดอก (rate = % ต่อปี) งวดสุดท้ายปิดยอดที่เหลือ
 * คืน { per, last, total, interest } หรือ { error }
 */
export function calcInstallment({ principal, months, type = 'zero', rate = 0 }) {
  const P = Number(principal), n = parseInt(months, 10), r = Number(rate) || 0;
  if (!(P > 0)) return { error: 'ใส่ยอดเต็มก่อน' };
  if (!(n >= 1)) return { error: 'ใส่จำนวนงวดก่อน' };
  if (type !== 'zero' && !(r > 0)) return { error: 'ใส่อัตราดอกเบี้ย' };
  if (type === 'zero' || type === 'flat') {
    const total = type === 'zero' ? P : round2(P + P * (r / 100) * n);
    const per = floor2(total / n);
    const last = round2(total - per * (n - 1));
    return { per, last, total, interest: round2(total - P) };
  }
  if (type === 'effective') {
    const m = r / 12 / 100;
    const per = round2((P * m) / (1 - Math.pow(1 + m, -n)));
    let bal = P;
    for (let k = 1; k < n; k++) bal = round2(bal + bal * m - per);
    const last = round2(bal + bal * m);
    const total = round2(per * (n - 1) + last);
    return { per, last, total, interest: round2(total - P) };
  }
  return { error: 'ไม่รู้จักแบบดอกเบี้ยนี้' };
}

/** ยอดของงวดนี้ตามแผน: งวดสุดท้ายใช้ยอดงวดสุดท้าย */
export function amountForTerm(plan, current, total) {
  if (!plan || !plan.per) return null;
  return current && total && current >= total && plan.last ? plan.last : plan.per;
}

/**
 * ความคืบหน้า: งวดนี้คืองวด current (ของเดือนปัจจุบัน)
 * left = งวดที่ยังต้องจ่าย รวมงวดนี้ถ้ายังไม่จ่าย, endLabel = เดือนที่จ่ายงวดสุดท้าย
 */
export function progress(item, now = new Date()) {
  if (!item.total) return null;
  const cur = Math.max(item.current || 0, 0);
  const left = Math.max(item.total - cur + (item.paid ? 0 : 1), 0);
  const end = new Date(now.getFullYear(), now.getMonth() + (item.total - Math.max(cur, 1)), 1);
  const endLabel = TH_MONTHS_SHORT[end.getMonth()] + '\u00a0' + String(end.getFullYear() + 543).slice(-2);
  return { current: cur, total: item.total, left, endLabel, isLast: cur >= item.total };
}
