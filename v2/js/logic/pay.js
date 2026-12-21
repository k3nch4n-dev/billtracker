// ติ๊กจ่าย / ยกเลิกจ่าย แบบย้อนกลับได้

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
