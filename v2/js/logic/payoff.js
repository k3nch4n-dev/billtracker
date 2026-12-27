// ลำดับปิดหนี้ (ฟังก์ชันล้วน): ปิดก้อนไหนก่อน หมดเมื่อไร และเสียดอกเบี้ยเท่าไร
// หนี้เก็บใน finance.debts: { id, name, balance (เงินต้นที่เหลือ), rate (% ต่อปี), min (จ่ายต่อเดือน), asOf (YYYY-MM ของยอด) }
// เป็นยอดประมาณ คิดดอกเบี้ยรายเดือน และถือว่าไม่ก่อหนี้เพิ่ม
import { TH_MONTHS_SHORT, monthKey } from './dates.js';

const EPS = 0.005;
const MAX_MONTHS = 600;
const RATE_GAP = 3; // ดอกเบี้ยต่างกันน้อยกว่านี้ (จุด) ถือว่าใกล้กัน ให้ปิดก้อนเล็กก่อน
const round2 = (n) => Math.round(n * 100) / 100;
const monthly = (d) => d.rate / 1200;

function monthsBetween(from, now) {
  const m = /^(\d{4})-(\d{2})$/.exec(from || '');
  return m ? Math.max(0, (now.getFullYear() - Number(m[1])) * 12 + now.getMonth() + 1 - Number(m[2])) : 0;
}

/** ยอดของเดือนนี้ ถ้าจ่ายตามงวดมาทุกเดือนตั้งแต่เดือนที่ใส่ยอดไว้ */
export function currentBalance(debt, now = new Date()) {
  let bal = Number(debt.balance) || 0;
  for (let k = monthsBetween(debt.asOf, now); k > 0 && bal > EPS; k--) bal = Math.max(0, bal * (1 + monthly(debt)) - debt.min);
  return round2(bal);
}

/**
 * ลำดับที่ควรเอาเงินไปโปะ
 * 1. ก้อนเล็ก (ไม่เกินค่างวดรวมของทุกก้อนหนึ่งเดือน) เล็กสุดก่อน จะได้มีค่างวดกลับมาเร็ว
 * 2. ที่เหลือดอกเบี้ยแพงก่อน ถ้าดอกใกล้กันเอาก้อนเล็กกว่า
 * 3. หนี้ที่ไม่มีดอกเบี้ยไว้ท้ายสุด โปะไปก็ไม่ประหยัด
 */
export function payoffOrder(debts) {
  const bySize = (a, b) => a.balance - b.balance;
  const paying = debts.filter((d) => d.rate > 0);
  const oneMonth = debts.reduce((s, d) => s + d.min, 0);
  const out = paying.filter((d) => d.balance <= oneMonth).sort(bySize);
  const rest = paying.filter((d) => d.balance > oneMonth);
  while (rest.length) {
    const top = Math.max(...rest.map((d) => d.rate));
    const next = rest.filter((d) => d.rate > top - RATE_GAP).sort(bySize)[0];
    out.push(rest.splice(rest.indexOf(next), 1)[0]);
  }
  return [...out, ...debts.filter((d) => !(d.rate > 0)).sort(bySize)];
}

/** จ่ายทีละเดือน roll = ก้อนที่ปิดแล้วเอาค่างวดไปโปะก้อนต่อไป คืน months เป็น null ถ้าจ่ายไม่มีวันหมด */
function simulate(order, extra, roll) {
  const bal = order.map((d) => d.balance);
  const closed = {};
  let interest = 0, month = 0;
  while (bal.some((b) => b > EPS)) {
    if (++month > MAX_MONTHS) return { months: null, interest: null, closed };
    let pool = extra;
    order.forEach((d, i) => {
      let paid = 0;
      if (bal[i] > EPS) {
        const add = bal[i] * monthly(d);
        interest += add;
        paid = Math.min(d.min, bal[i] + add);
        bal[i] += add - paid;
      }
      if (roll) pool += d.min - paid;
    });
    order.forEach((d, i) => {
      if (d.rate > 0 && bal[i] > EPS) { const p = Math.min(pool, bal[i]); bal[i] -= p; pool -= p; }
      if (bal[i] <= EPS && !closed[d.id]) closed[d.id] = month;
    });
  }
  return { months: month, interest: round2(interest), closed };
}

/**
 * แผนปิดหนี้: { rows: [{ ...debt, balance, month }], months, interest, base, saved } หรือ null ถ้าไม่มีหนี้
 * month = ปิดได้ในเดือนที่เท่าไร (1 = เดือนนี้), base = ถ้าจ่ายแค่ตามงวด, saved = ดอกเบี้ยที่ประหยัดได้
 */
export function payoffPlan(debts = [], extra = 0, now = new Date()) {
  const live = debts.map((d) => ({ ...d, rate: Number(d.rate) || 0, min: Number(d.min) || 0 }))
    .map((d) => ({ ...d, balance: currentBalance(d, now) })).filter((d) => d.balance > EPS);
  if (!live.length) return null;
  const order = payoffOrder(live);
  const plan = simulate(order, Math.max(0, Number(extra) || 0), true);
  const base = simulate(order, 0, false);
  return {
    rows: order.map((d) => ({ ...d, month: plan.closed[d.id] || null })),
    months: plan.months,
    interest: plan.interest,
    base: { months: base.months, interest: base.interest },
    saved: plan.months && base.months ? Math.max(0, round2(base.interest - plan.interest)) : null,
  };
}

/** เดือนที่ n นับจากเดือนนี้ (1 = เดือนนี้) เช่น "ก.ค. 70" */
export function monthAt(n, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth() + n - 1, 1);
  return TH_MONTHS_SHORT[d.getMonth()] + '\u00a0' + String(d.getFullYear() + 543).slice(-2);
}

/** แปลงค่าจากฟอร์มหนี้ คืน { data } หรือ { errors } */
export function parseDebtForm(f, now = new Date()) {
  const errors = {};
  const num = (v) => { const s = String(v ?? '').replace(/,/g, '').trim(); return s === '' ? NaN : Number(s); };
  const name = String(f.name || '').trim();
  const balance = num(f.balance), rate = num(f.rate), min = num(f.min);
  if (!name) errors.name = 'ใส่ชื่อหนี้ก่อน';
  if (!(balance > 0)) errors.balance = 'ใส่ยอดที่เหลือ';
  if (!(rate >= 0 && rate <= 100)) errors.rate = 'ใส่ 0 ถ้าไม่มีดอกเบี้ย';
  if (!(min > 0)) errors.min = 'ใส่ยอดที่จ่ายต่อเดือน';
  else if (!errors.balance && !errors.rate && min <= balance * rate / 1200) errors.min = 'น้อยกว่าดอกเบี้ยต่อเดือน หนี้จะไม่ลด';
  if (Object.keys(errors).length) return { errors };
  return { data: { name, balance: round2(balance), rate, min: round2(min), asOf: monthKey(now) } };
}
