// ติ๊กจ่าย / ยกเลิกจ่าย แบบย้อนกลับได้
import { isExcluded } from './totals.js';

/** เปลี่ยนสถานะจ่ายของบิลตาม id คืนค่าเดิมไว้ใช้ "เลิกทำ" */
export function setPaid(items, ids, paid, now = Date.now()) {
  const want = new Set(ids);
  const before = [];
  for (const i of items) {
    if (!want.has(i.id) || !!i.paid === paid) continue;
    before.push({ id: i.id, paid: !!i.paid, paidAt: i.paidAt });
    i.paid = paid;
    if (paid) i.paidAt = now; else delete i.paidAt;
  }
  return before;
}

const cents = (n) => Math.round(n * 100) / 100;

/**
 * ติ๊กจ่าย/ยกเลิกจ่าย พร้อมปรับ "เงินที่มีตอนนี้" (ถ้าใส่ไว้) ตามบิลที่นับในยอดรวม
 * item.cashTaken จำยอดที่หักไป ยกเลิกจ่ายจึงคืนเท่าที่หักจริง คืนค่าไว้ใช้ undoPay
 */
export function payBills(st, ids, paid, now = Date.now()) {
  const before = setPaid(st.items, ids, paid, now);
  const cash = Number(st.finance.cash) || 0;
  let delta = 0;
  for (const b of before) {
    const it = st.items.find((i) => i.id === b.id);
    if (paid && cash && !isExcluded(it, st.groups)) {
      it.cashTaken = Number(it.amount) || 0;
      delta -= it.cashTaken;
    } else if (!paid && it.cashTaken !== undefined) {
      b.cashTaken = it.cashTaken;
      delta += it.cashTaken;
      delete it.cashTaken;
    }
  }
  if (delta) st.finance.cash = cents(cash + delta);
  return { before, delta };
}

export function undoPay(st, { before, delta }) {
  restorePaid(st.items, before);
  for (const b of before) {
    const it = st.items.find((i) => i.id === b.id);
    if (!it) continue;
    if (b.cashTaken === undefined) delete it.cashTaken; else it.cashTaken = b.cashTaken;
  }
  if (delta) st.finance.cash = cents((Number(st.finance.cash) || 0) - delta);
}

/** ใส่เงินที่มีใหม่: ยอดใหม่รวมบิลที่จ่ายไปแล้ว ยกเลิกจ่ายทีหลังจึงไม่ต้องคืน */
export function setCash(st, cash) {
  if (cash === (Number(st.finance.cash) || 0)) return;
  st.finance.cash = cash;
  for (const i of st.items) delete i.cashTaken;
}

/** คืนสถานะตามที่ setPaid เก็บไว้ */
export function restorePaid(items, before) {
  const map = new Map(before.map((b) => [b.id, b]));
  for (const i of items) {
    const b = map.get(i.id);
    if (!b) continue;
    i.paid = b.paid;
    if (b.paidAt === undefined) delete i.paidAt; else i.paidAt = b.paidAt;
  }
}

export function startOfDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}
