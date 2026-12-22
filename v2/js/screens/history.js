import { html } from '../ui/dom.js';
import { baht, sum } from '../logic/money.js';
import { countedItems } from '../logic/totals.js';
import { monthLabel, TH_MONTHS, TH_MONTHS_SHORT } from '../logic/dates.js';

const shortLabel = (label) => {
  const i = TH_MONTHS.findIndex((m) => String(label).startsWith(m));
  return i >= 0 ? TH_MONTHS_SHORT[i] : String(label).slice(0, 4);
};

export function render({ store }) {
  const { history, items, groups } = store.state;
  const bars = [...history.slice(-5).map((h) => ({ label: shortLabel(h.label), total: h.total })), { label: shortLabel(monthLabel()), total: sum(countedItems(items, groups)), cur: true }];
  const max = Math.max(...bars.map((b) => b.total), 1);
  return html`<main class="screen" data-key="history">
    <h1 class="title">ประวัติ</h1>
    <div class="list"><div class="hbar" role="img" aria-label="${'ยอดบิลรายเดือน: ' + bars.map((b) => b.label + ' ' + baht(b.total, { decimals: 0 })).join(', ')}">
      ${bars.map((b) => html`<div class="${b.cur ? 'cur' : ''}"><i style="height:${Math.round((b.total / max) * 100)}px"></i>${b.label}</div>`)}
    </div></div>
    <div class="sec">รอบที่ปิดแล้ว<span>${history.length} เดือน</span></div>
    ${history.length ? html`<div class="list">${history.map((h, idx) => ({ h, idx })).reverse().map(({ h, idx }) => {
      const counted = (h.items || []).filter((i) => !i.excluded);
      const paid = counted.filter((i) => i.paid).length;
      const n = counted.length;
      return html`<button type="button" class="row" data-action="open-month" data-index="${idx}"><div class="row-mid"><div class="row-name">${h.label}</div>
        <div class="row-sub">${paid === n ? `จ่ายครบ ${paid}/${n}` : `จ่าย ${paid}/${n} · ค้าง ${n - paid} ยกไปเดือนถัดไป`}</div></div>
        <div class="row-amt">${baht(h.total, { decimals: 0 })}</div></button>`;
    })}</div>` : html`<div class="list"><div class="empty">ยังไม่มีประวัติ ปิดรอบเดือนครั้งแรกแล้วจะเริ่มเก็บให้</div></div>`}
  </main>`;
}
