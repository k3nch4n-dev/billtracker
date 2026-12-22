import { html } from '../ui/dom.js';
import { baht, sum } from '../logic/money.js';
import { monthLabel, effectiveDue } from '../logic/dates.js';
import { dueSoon, groupSummaries } from '../logic/priority.js';
import { countedItems, isExcluded, EXCLUDED_LABEL } from '../logic/totals.js';
import { startOfDay } from '../logic/pay.js';
import { logoTile } from '../ui/logo.js';
import { dueTag, groupHref, payButton, swipeRow, eyeButton } from './common.js';
import { syncBanner, syncLine } from './settings.js';

function soonRow(s, groups, justPaid) {
  const isGroup = s.kind === 'group';
  const all = isGroup ? s.items : [s.item];
  const ids = all.filter((i) => !i.paid).map((i) => i.id);
  const paidIds = all.filter((i) => i.paid).map((i) => i.id);
  const name = isGroup ? s.group : s.item.name;
  const href = isGroup ? groupHref(s.group) : '';
  const sub = s.paid ? html`<span>จ่ายแล้ววันนี้</span>`
    : isGroup ? html`${dueTag(s.days, groups[s.group] && groups[s.group].due)}<span>${s.items.length} รายการ</span>`
    : s.item.carry ? html`<span class="tag late">ค้างจากเดือนก่อน</span>` : dueTag(s.days, effectiveDue(s.item, groups));
  const amount = isGroup ? (s.paid ? sum(s.items) : s.amount) : s.item.amount;
  const uncounted = isExcluded(all[0], groups) ? html`<span class="tag off">${EXCLUDED_LABEL}</span>` : '';
  const fresh = paidIds.some((id) => justPaid.has(id));
  const row = html`<div data-key="row" class="row ${s.paid ? 'is-paid' : ''} ${fresh ? 'just-paid' : ''}">
      ${isGroup ? html`<a class="row-mid" href="${href}"><span class="row-name">${name}</span><span class="row-sub">${sub}${uncounted}</span></a>`
        : html`<button type="button" class="row-mid" data-action="edit" data-id="${s.item.id}" aria-label="แก้ไข ${name}"><span class="row-name">${name}</span><span class="row-sub">${sub}${uncounted}</span></button>`}
      <div class="row-amt">${baht(amount, { decimals: 0 })}</div>
      ${payButton(ids, paidIds, name, justPaid)}</div>`;
  return swipeRow((isGroup ? (s.excluded ? 'gx:' : 'g:') : 'i:') + (isGroup ? s.group : s.item.id), ids, name, row);
}

export function render({ store, sync, justPaid = new Set() }) {
  const { items, groups } = store.state;
  const now = new Date();
  // ยอดสรุปนับเฉพาะบิลของเรา ส่วนรายการด้านล่างยังแสดงครบทุกกลุ่ม
  const mine = countedItems(items, groups);
  const remaining = sum(mine.filter((i) => !i.paid));
  const total = sum(mine);
  const paidCount = mine.filter((i) => i.paid).length;
  const soon = dueSoon(items, groups, now, 7, startOfDay(now));
  const summaries = groupSummaries(items, groups, now).sort((a, b) => a.excluded - b.excluded || a.allPaid - b.allPaid || b.remaining - a.remaining);
  const ratio = total ? (total - remaining) / total : 0;

  const summary = html`
    <section class="summary" data-key="summary" aria-label="สรุปเดือนนี้">
      <div class="sum-top"><span>${monthLabel(now)}</span>${items.length ? html`<button type="button" class="linkbtn ${remaining ? '' : 'all-paid'}" data-action="close-month">ปิดรอบเดือน</button>` : ''}</div>
      <div class="amount-row"><div class="sum-big" data-count="${remaining}">${baht(remaining)}</div>${items.length ? eyeButton() : ''}</div>
      <div class="sum-lbl">${remaining > 0 ? 'ยังต้องจ่ายเดือนนี้' : mine.length ? 'จ่ายครบทุกบิลแล้ว' : items.length ? 'ไม่มีบิลที่นับในยอดรวม' : 'ยังไม่มีบิล'}</div>
      ${items.length ? html`<div class="progress" role="progressbar" aria-label="จ่ายไปแล้ว" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ratio * 100)}"><i style="transform:scaleX(${ratio.toFixed(4)})"></i></div>
      <div class="sum-foot"><span>จ่ายแล้ว <b>${paidCount} จาก ${mine.length}</b> บิล</span><span>ทั้งเดือน <b>${baht(total, { decimals: 0 })}</b></span></div>` : ''}
      ${syncLine(store, sync)}
    </section>`;

  const soonList = html`
    <div class="sec" data-key="soon-h">ใกล้ครบกำหนด<span>ภายใน 7 วัน</span></div>
    ${soon.length ? html`<div class="list" data-key="soon">${soon.map((s) => soonRow(s, groups, justPaid))}</div>`
    : html`<div class="list" data-key="soon-empty"><div class="empty">ไม่มีบิลใกล้ครบกำหนด</div></div>`}`;

  const groupList = html`
    <div class="sec" data-key="groups-h">ทุกกลุ่ม<span>${summaries.length} กลุ่ม</span></div>
    ${summaries.length ? html`<div class="list" data-key="groups">${summaries.map((g) => html`
      <a class="row ${g.allPaid ? 'is-paid' : ''}" data-key="${'grp:' + g.name}" data-flip href="${groupHref(g.name)}">
        ${logoTile(g.meta.logo, g.name)}
        <div class="row-mid"><div class="row-name">${g.name}</div>
          <div class="row-sub"><span>${g.allPaid ? 'จ่ายครบแล้ว' : `จ่ายแล้ว ${g.paidCount} จาก ${g.items.length}`}</span>${g.excluded ? html`<span class="tag off">${EXCLUDED_LABEL}</span>` : g.uncounted > 0 ? html`<span>ไม่นับอีก ${baht(g.uncounted, { decimals: 0 })}</span>` : ''}</div>
          <div class="bar"><i style="transform:scaleX(${(g.paidCount / g.items.length).toFixed(4)})"></i></div></div>
        <div class="row-amt">${g.allPaid ? '' : baht(g.remaining, { decimals: 0 })}</div>
        <span class="chev" aria-hidden="true">›</span></a>`)}</div>`
    : html`<div class="list" data-key="groups-empty"><div class="empty">ยังไม่มีบิล กด "+ เพิ่มบิล" เพื่อเริ่ม</div></div>`}
`;

  return html`<main class="screen" data-key="home">
    <h1 class="sr-only">BillTracker</h1>
    ${syncBanner(store, sync)}
    <div class="cols"><div>${summary}${soonList}</div><div>${groupList}</div></div>
    <button type="button" class="fab" data-action="add">+ เพิ่มบิล</button>
  </main>`;
}
