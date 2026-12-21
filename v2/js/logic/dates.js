// วันที่และวันครบกำหนด
export const TH_MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
export const TH_MONTHS_SHORT = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];

export function monthLabel(d = new Date()) {
  return TH_MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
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

/** ข้อความสั้นๆ บอกสถานะวันครบกำหนด */
export function dueText(days, dueDay) {
  if (days === null || days === undefined) return null;
  if (days < 0) return { tone: 'late', text: 'เลยกำหนด ' + (-days) + ' วัน' };
  if (days === 0) return { tone: 'soon', text: 'ครบกำหนดวันนี้' };
  if (days === 1) return { tone: 'soon', text: 'พรุ่งนี้' };
  if (days <= 3) return { tone: 'soon', text: 'อีก ' + days + ' วัน' };
  return { tone: 'ok', text: 'อีก ' + days + ' วัน · วันที่ ' + dueDay };
}
