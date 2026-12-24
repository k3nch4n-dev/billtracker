// รายการ "ใกล้ครบกำหนด" สำหรับหน้าหลัก
import { effectiveDue, groupName, isCarried, itemDueDays } from './dates.js';
import { sum } from './money.js';
import { countedItems, isExcluded } from './totals.js';

/**
 * คืนรายการที่ยังไม่จ่ายและครบกำหนดภายใน `within` วัน (รวมที่เลยกำหนด และที่ค้างจากเดือนก่อน)
 * บิลที่ใช้วันครบกำหนดของกลุ่ม จะรวมเป็นแถวเดียวต่อกลุ่ม (เช่น "บัตร KTC 5 รายการ")
 * บิลที่ไม่นับในยอดรวมแยกเป็นอีกแถว ยอดของแต่ละแถวจึงนับหรือไม่นับทั้งแถว
 * บิลที่จ่ายไปตั้งแต่ `paidSince` (เช่น ต้นวันนี้) ยังแสดงอยู่ จะได้เห็นว่าจ่ายแล้วและกดยกเลิกได้
 * ผลลัพธ์: [{ kind:'item', item, days, paid } | { kind:'group', group, items, amount, days, paid }]
 *   amount ของกลุ่ม = ยอดที่ยังไม่จ่าย, paid = จ่ายครบทุกบิลในแถวแล้ว
 */
export function dueSoon(items, groups = {}, now = new Date(), within = 7, paidSince = Infinity) {
  const out = [];
  const byGroup = {};
  for (const item of items) {
    if (item.paid && !(item.paidAt >= paidSince)) continue;
    const own = !!item.due;
    const due = effectiveDue(item, groups);
    let days = itemDueDays(item, groups, now);
    if (isCarried(item, groups, now) && (days === null || days > 0)) days = -1;
    if (days === null || days > within) continue;
    if (!own && due) {
      const g = groupName(item);
      const excluded = isExcluded(item, groups);
      const key = (excluded ? 'x:' : 'n:') + days + ':' + g; // คนละเดือนคนละแถว
      (byGroup[key] = byGroup[key] || { kind: 'group', group: g, excluded, items: [], days }).items.push(item);
      byGroup[key].days = Math.min(byGroup[key].days, days);
    } else {
      out.push({ kind: 'item', item, days, paid: !!item.paid });
    }
  }
  for (const g of Object.values(byGroup)) {
    const unpaid = g.items.filter((i) => !i.paid);
    g.amount = sum(unpaid);
    g.paid = unpaid.length === 0;
    out.push(g);
  }
  // ที่ยังไม่จ่ายขึ้นก่อน เรียงตามวัน
  return out.sort((a, b) => (a.paid - b.paid) || (a.days - b.days));
}

/** สรุปของแต่ละกลุ่มสำหรับรายการกลุ่มหน้าหลัก */
export function groupSummaries(items, groups = {}, now = new Date()) {
  const map = {};
  for (const item of items) (map[groupName(item)] = map[groupName(item)] || []).push(item);
  return Object.entries(map).map(([name, list]) => {
    const unpaid = list.filter((i) => !i.paid);
    // กลุ่มที่นับบางบิล: remaining คือเฉพาะที่นับ ส่วนที่ไม่นับอยู่ใน uncounted
    const excluded = list.every((i) => isExcluded(i, groups));
    const main = excluded ? unpaid : countedItems(unpaid, groups);
    const ds = unpaid.map((i) => (isCarried(i, groups, now) ? -1 : itemDueDays(i, groups, now))).filter((d) => d !== null);
    return {
      name,
      items: list,
      total: sum(list),
      remaining: sum(main),
      uncounted: sum(unpaid) - sum(main),
      excluded,
      allPaid: unpaid.length === 0,
      paidCount: list.length - unpaid.length,
      days: ds.length ? Math.min(...ds) : null,
      meta: groups[name] || {},
    };
  });
}
