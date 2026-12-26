// บิลหรือกลุ่มที่ตั้ง "ไม่นับในยอดรวม" (เช่น บิลที่คนอื่นจ่าย): ยังแสดงยอดจริงและติ๊กจ่ายได้ แต่ไม่รวมในยอดของเรา
// ทั้งกลุ่ม: groups[ชื่อกลุ่ม].excluded = true บิลใหม่ในกลุ่มจึงไม่ถูกนับไปด้วย
// รายบิล: item.excluded = true
import { groupName } from './dates.js';

export const EXCLUDED_LABEL = 'ไม่นับในยอดรวม';

export function isExcluded(item, groups = {}) {
  return !!item.excluded || !!(groups[groupName(item)] || {}).excluded;
}

/** ยังไม่มียอดต้องจ่าย (เช่น ผ่อนที่ยังไม่เริ่ม): ไม่มีปุ่มจ่าย ไม่นับเป็นบิลที่ต้องจ่ายหรือบิลค้าง */
export const isZero = (item) => !item.paid && !(Number(item.amount) > 0);

/** เฉพาะบิลที่นับในยอดรวม */
export function countedItems(items, groups = {}) {
  return items.filter((i) => !isExcluded(i, groups));
}
