// การจัดรูปแบบเงินบาทและผลรวม

// โหมดซ่อนยอดเงิน (ปุ่มรูปตา): ทุกที่ที่แสดงเงินจะเป็นจุดแทน ยกเว้นช่องกรอกในฟอร์ม
let masked = false;
export const MASK = '฿••••';
export function setMasked(v) { masked = !!v; }
export function isMasked() { return masked; }

export function baht(n, { decimals = 2 } = {}) {
  if (masked) return MASK;
  const v = Number(n) || 0;
  return '฿' + v.toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** แสดงสตางค์เฉพาะเมื่อมีเศษ ใช้ในแถวที่ที่แคบ */
export function bahtShort(n) {
  return baht(n, { decimals: Number.isInteger(Number(n) || 0) ? 0 : 2 });
}

export function sum(list) {
  return list.reduce((s, i) => s + (Number(i.amount) || 0), 0);
}
