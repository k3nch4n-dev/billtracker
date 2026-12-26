// ยอดบัตรเครดิตรอบนี้: ถ้าผู้ใช้ใส่จากใบแจ้งหนี้ใช้ค่านั้น ถ้าไม่ใส่ประมาณให้เอง
// ยอดเต็ม = ผลรวมบิลในกลุ่มบัตร (ทั้งที่จ่ายแล้วและยังไม่จ่าย)
// ขั้นต่ำ = 8% ของยอดเต็ม ปัดขึ้นเป็นบาท (เกณฑ์ ธปท. ถึงสิ้นปี 2571) บางธนาคารมีขั้นต่ำเป็นบาท จึงเป็นแค่ยอดประมาณ
import { groupName } from './dates.js';
import { sum } from './money.js';

export const MIN_RATE = 0.08;

export function cardAmounts(state, name) {
  const items = state.items.filter((i) => groupName(i) === name);
  const set = ((state.finance && state.finance.cards) || {})[name] || {};
  const estFull = Math.round(sum(items) * 100) / 100;
  const full = set.full > 0 ? set.full : estFull;
  const estMin = Math.ceil(full * MIN_RATE);
  const min = set.min > 0 ? set.min : Math.min(estMin, full);
  return { full, min, fullEst: !(set.full > 0), minEst: !(set.min > 0), estFull, estMin: Math.min(Math.ceil(estFull * MIN_RATE), estFull) };
}

/** ขั้นต่ำจากใบแจ้งหนี้ ถ้ามากกว่ายอดที่กำลังจะจ่าย (บัตรอาจมีรายการที่ไม่ได้ใส่เป็นบิล) ไม่งั้นคืน 0 */
export function minAbove(state, name, amount) {
  if (!(state.groups[name] || {}).isCard) return 0;
  const min = Number(((state.finance.cards || {})[name] || {}).min) || 0;
  return min > amount ? min : 0;
}

/** ตอนปิดรอบ ล้างยอดที่ใส่จากใบแจ้งหนี้ ให้กลับไปประมาณใหม่ในรอบถัดไป */
export function clearStatementAmounts(finance) {
  const cards = { ...((finance && finance.cards) || {}) };
  for (const k of Object.keys(cards)) {
    const { full, min, ...rest } = cards[k];
    cards[k] = rest;
  }
  return { ...finance, cards };
}
