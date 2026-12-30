// การจัดรูปแบบเงินบาทและผลรวม

// โหมดซ่อนยอดเงิน (ปุ่มรูปตา): ทุกที่ที่แสดงเงินจะเป็นจุดแทน ยกเว้นช่องกรอกในฟอร์ม
let masked = false;
export const MASK = '฿••••';
export function setMasked(v) { masked = !!v; }
export function isMasked() { return masked; }

export function baht(n, { decimals = 2 } = {}) {
  return masked ? MASK : format(n, decimals);
}

function format(n, decimals) {
  return '฿' + (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** ยอดจริงแม้ซ่อนยอดอยู่ ใช้เฉพาะรูปสรุปที่ผู้ใช้ตั้งใจส่งให้คนอื่น */
export const realBaht = (n) => format(n, Number.isInteger(Number(n) || 0) ? 0 : 2);

/** แสดงสตางค์เฉพาะเมื่อมีเศษ ใช้ในแถวที่ที่แคบ */
export function bahtShort(n) {
  return baht(n, { decimals: Number.isInteger(Number(n) || 0) ? 0 : 2 });
}

export function sum(list) {
  return list.reduce((s, i) => s + (Number(i.amount) || 0), 0);
}
