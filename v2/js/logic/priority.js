// รายการ "ใกล้ครบกำหนด" สำหรับหน้าหลัก
import { groupName, isCarried, isCharged, payDays, payDue } from './dates.js';
import { sum } from './money.js';
import { countedItems, isExcluded, isZero } from './totals.js';

/** ชื่อบิลที่ตัดยอดและวงเล็บท้ายชื่อ เช่น "ABC สินเชื่อ ฿5,000" และ "ABC สินเชื่อ (หารครึ่ง)" = "ABC สินเชื่อ" */
export const baseName = (name) => String(name).replace(/[\s-]*(฿\s*[\d,.]+|\([^()]*\))\s*$/, '').trim() || String(name);

/** บิลที่ชื่อหลักเดียวกันและครบกำหนดวันเดียวกัน คือใบเดียวกัน รวมเป็นแถวเดียว ถึงจะอยู่คนละกลุ่ม */
function bundle(rows, groups, now) {
  const map = new Map();
  for (const r of rows) {
    const key = [r.days, isCarried(r.item, groups, now) ? 'c' : '', baseName(r.item.name)].join(':');
    map.set(key, [...(map.get(key) || []), r]);
  }
  return [...map].map(([key, list]) => {
    if (list.length === 1) return list[0];
    const items = list.map((r) => r.item);
    const unpaid = items.filter((i) => !i.paid);
    const shown = unpaid.length ? unpaid : items;
    return { kind: 'bundle', key, name: baseName(items[0].name), items, days: list[0].days, amount: sum(shown),
      uncounted: sum(shown.filter((i) => isExcluded(i, groups))), paid: !unpaid.length };
  });
}

/**
 * คืนรายการที่ยังไม่จ่ายและครบกำหนดภายใน `within` วัน (รวมที่เลยกำหนด และที่ค้างจากเดือนก่อน)
 * บิลที่ใช้วันครบกำหนดของกลุ่ม จะรวมเป็นแถวเดียวต่อกลุ่ม (เช่น "บัตร KTC 5 รายการ")
 * บิลที่ตัดบัตรแล้วรวมอยู่ในแถวของกลุ่มบัตร ตามวันครบกำหนดของบัตร
 * บิลของกลุ่มที่ไม่นับในยอดรวมแยกเป็นอีกแถว
 * บิลที่มีวันของตัวเองและเป็นใบเดียวกัน (ดู bundle) รวมเป็นแถวเดียว ส่วนที่ไม่นับอยู่ใน uncounted
 * บิลที่จ่ายไปตั้งแต่ `paidSince` (เช่น ต้นวันนี้) ยังแสดงอยู่ จะได้เห็นว่าจ่ายแล้วและกดยกเลิกได้
 * ผลลัพธ์: [{ kind:'item', item, days, paid } | { kind:'group', group, items, amount, days, paid }
 *          | { kind:'bundle', key, name, items, amount, uncounted, days, paid }]
 *   amount ของกลุ่ม = ยอดที่ยังไม่จ่าย, paid = จ่ายครบทุกบิลในแถวแล้ว
 */
export function dueSoon(items, groups = {}, now = new Date(), within = 7, paidSince = Infinity) {
  const rows = [];
  const byGroup = {};
  for (const item of items) {
    if (isZero(item)) continue;
    if (item.paid && !(item.paidAt >= paidSince)) continue;
    const own = !!item.due && !isCharged(item, groups, now);
    const due = payDue(item, groups, now);
    let days = payDays(item, groups, now);
    if (isCarried(item, groups, now) && (days === null || days > 0)) days = -1;
    if (days === null || days > within) continue;
    if (!own && due) {
      const g = groupName(item);
      const excluded = isExcluded(item, groups);
      const key = (excluded ? 'x:' : 'n:') + days + ':' + g; // คนละเดือนคนละแถว
      (byGroup[key] = byGroup[key] || { kind: 'group', group: g, excluded, items: [], days }).items.push(item);
      byGroup[key].days = Math.min(byGroup[key].days, days);
    } else {
      rows.push({ kind: 'item', item, days, paid: !!item.paid });
    }
  }
  const out = bundle(rows, groups, now);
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
  return Object.entries(map).map(([name, all]) => {
    const list = all.filter((i) => !isZero(i));
    const unpaid = list.filter((i) => !i.paid);
    // กลุ่มที่นับบางบิล: remaining คือเฉพาะที่นับ ส่วนที่ไม่นับอยู่ใน uncounted
    const excluded = all.every((i) => isExcluded(i, groups));
    const main = excluded ? unpaid : countedItems(unpaid, groups);
    const ds = unpaid.map((i) => (isCarried(i, groups, now) ? -1 : payDays(i, groups, now))).filter((d) => d !== null);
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
