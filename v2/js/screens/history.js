import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { baht, sum } from '../logic/money.js';
import { countedItems } from '../logic/totals.js';
import { monthLabel, roundMonth, TH_MONTHS, TH_MONTHS_SHORT } from '../logic/dates.js';

const shortLabel = (label) => {
  const i = TH_MONTHS.findIndex((m) => String(label).startsWith(m));
  return i >= 0 ? TH_MONTHS_SHORT[i] : String(label).slice(0, 4);
};

export function render({ store }) {
  const { history, items, groups } = store.state;
  const bars = [...history.slice(-5).map((h) => ({ label: shortLabel(h.label), total: h.total })), { label: shortLabel(monthLabel(roundMonth(history))), total: sum(countedItems(items, groups)), cur: true }];
  const max = Math.max(...bars.map((b) => b.total), 1);
  return html`<main class="screen" data-key="history">
    <h1 class="title">ประวัติ</h1>
    <section class="card pad"><div class="hbar" role="img" aria-label="${'ยอดบิลรายเดือน: ' + bars.map((b) => b.label + ' ' + baht(b.total, { decimals: 0 })).join(', ')}">
      ${bars.map((b) => html`<div class="${b.cur ? 'cur' : ''}"><i style="height:${Math.round((b.total / max) * 104)}px"></i>${b.label}</div>`)}
    </div></section>
    <section class="card">
    <h2 class="card-head">รอบที่ปิดแล้ว</h2>
    ${history.length ? history.map((h, idx) => ({ h, idx })).reverse().map(({ h, idx }) => {
      const counted = (h.items || []).filter((i) => !i.excluded);
      const paid = counted.filter((i) => i.paid).length;
      const n = counted.length;
      return html`<button type="button" class="row" data-action="open-month" data-index="${idx}"><span class="row-mid"><span class="row-name">${h.label}</span>
        <span class="row-sub"><span>${paid === n ? `จ่ายครบ ${paid}/${n}` : `จ่าย ${paid}/${n} · ค้าง ${n - paid}`}</span></span></span>
        <span class="row-amt">${baht(h.total, { decimals: 0 })}</span>${raw(ICONS.next)}</button>`;
    }) : html`<div class="empty">เริ่มเก็บเมื่อปิดรอบเดือนแรก</div>`}
    </section>
  </main>`;
}
