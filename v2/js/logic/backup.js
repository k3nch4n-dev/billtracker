// สำรอง/กู้คืนข้อมูล ไม่รวม token GitHub เด็ดขาด

export const BACKUP_KIND = 'billtracker-backup';

export function makeBackup(state, now = new Date()) {
  return {
    kind: BACKUP_KIND,
    version: 2,
    exportedAt: now.toISOString(),
    items: state.items,
    history: state.history,
    groups: state.groups,
    finance: state.finance,
  };
}

export function backupFileName(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `billtracker-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

/**
 * อ่านข้อความสำรอง: รับทั้งแบบใหม่ (object) แบบ data.json และแบบแอปเดิม (array ของบิล)
 * คืน { data } หรือ { error }
 */
export function parseBackup(text) {
  let v;
  try { v = JSON.parse(String(text || '').trim()); } catch { return { error: 'ข้อความนี้ไม่ใช่ข้อมูลสำรอง ลองคัดลอกมาใหม่ทั้งหมด' }; }
  const okItems = (a) => Array.isArray(a) && a.every((i) => i && typeof i === 'object' && typeof i.name === 'string');
  if (Array.isArray(v)) {
    if (!okItems(v)) return { error: 'รายการบิลในข้อมูลสำรองไม่ครบ' };
    return { data: { items: v } };
  }
  if (v && typeof v === 'object' && okItems(v.items)) {
    const data = { items: v.items };
    if (Array.isArray(v.history)) data.history = v.history;
    if (v.groups && typeof v.groups === 'object') data.groups = v.groups;
    if (v.finance && typeof v.finance === 'object') data.finance = { ...v.finance, cards: v.finance.cards || {} };
    return { data };
  }
  return { error: 'ไม่พบรายการบิลในข้อมูลนี้' };
}

/** สรุปสั้นๆ ให้ผู้ใช้เห็นก่อนกดกู้คืน */
export function describeBackup(data) {
  const parts = [`บิล ${data.items.length} รายการ`];
  if (data.history) parts.push(`ประวัติ ${data.history.length} เดือน`);
  if (data.groups) parts.push(`ตั้งค่ากลุ่ม ${Object.keys(data.groups).length} กลุ่ม`);
  if (data.finance) parts.push('ตัวเลขการเงิน');
  return parts.join(', ');
}
