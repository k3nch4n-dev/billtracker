// พิมพ์ยอดเงินจากแป้นตัวเลขในฟอร์มบิล
const MAX_DIGITS = 9;

/** กดหนึ่งปุ่ม ('0'-'9', '.', 'x' = ลบ) คืนข้อความใหม่ที่ใส่คั่นหลักแล้ว */
export function pressKey(text, key) {
  let v = String(text ?? '').replace(/,/g, '');
  if (key === 'x') v = v.slice(0, -1);
  else if (key === '.') v = v.includes('.') ? v : (v || '0') + '.';
  else if (/\.\d\d$/.test(v)) return group(v);
  else if (!v.includes('.') && v.length >= MAX_DIGITS) return group(v);
  else v = v === '0' ? key : v + key;
  return group(v);
}

/** ใส่คั่นหลักพัน คงจุดและศูนย์ท้ายที่กำลังพิมพ์ไว้ ข้อความที่ไม่ใช่ตัวเลขคืนตามเดิม */
export function group(text) {
  const v = String(text ?? '').replace(/,/g, '').trim();
  if (!/^\d*\.?\d*$/.test(v)) return String(text);
  const [int, dec] = v.split('.');
  return int.replace(/\B(?=(\d{3})+$)/g, ',') + (dec === undefined ? '' : '.' + dec);
}
