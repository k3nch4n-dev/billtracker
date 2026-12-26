import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { baht, bahtShort, sum } from '../logic/money.js';
import { monthLabel, roundMonth, dueStatus, isCarried } from '../logic/dates.js';
import { dueSoon, groupSummaries } from '../logic/priority.js';
import { minAbove } from '../logic/card.js';
import { countedItems, isExcluded, isZero, EXCLUDED_LABEL } from '../logic/totals.js';
import { startOfDay } from '../logic/pay.js';
import { hx } from '../ui/haptics.js';
import { logoTile } from '../ui/logo.js';
import { dueTag, statusTag, groupHref, payButton, swipeRow, eyeButton, bigAmount } from './common.js';
import { syncBanner, syncLine } from './settings.js';
import { calendarView } from './calendar.js';

// มุมมองของหน้าหลัก: รายการ หรือ ปฏิทิน (app.js จำค่าล่าสุดไว้ในเครื่อง)
let view = 'list';
export const setView = (v) => { view = v === 'cal' ? 'cal' : 'list'; };


/** เกจครึ่งวง: จ่ายไปแล้วเท่าไรของทั้งเดือน เขียวเมื่อจ่ายครบ */
function gauge(ratio, full, inner) {
  const arc = 'M14 150A136 136 0 0 1 286 150';
  return html`<div class="gauge ${full ? 'is-full' : ''}">
    <svg viewBox="0 0 300 172" role="progressbar" aria-label="จ่ายไปแล้ว" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ratio * 100)}">
      <defs><linearGradient id="gauge-fill" x1="0" y1="1" x2="1" y2="0"><stop class="from" offset="0"></stop><stop class="to" offset=".6"></stop></linearGradient></defs>
      <path class="track" d="${arc}"></path>
      <path class="fill" pathLength="100" stroke="url(#gauge-fill)" d="${arc}" style="stroke-dasharray:100 200;stroke-dashoffset:${(100 - 100 * ratio).toFixed(1)}"></path>
      <g class="knob-g" style="transform:rotate(${(180 * ratio).toFixed(1)}deg)"><circle class="knob" cx="14" cy="150" r="15"></circle></g>
    </svg>
    <div class="gauge-text">${inner}</div></div>`;
}

function soonRow(s, state, justPaid) {
  const { groups } = state;
  const isGroup = s.kind === 'group', isBundle = s.kind === 'bundle';
  const all = isGroup || isBundle ? s.items : [s.item];
  const ids = all.filter((i) => !i.paid).map((i) => i.id);
  const paidIds = all.filter((i) => i.paid).map((i) => i.id);
  const name = isGroup ? s.group : isBundle ? s.name : s.item.name;
  const href = isGroup ? groupHref(s.group) : '';
  const min = isGroup && !s.paid ? minAbove(state, s.group, sum(s.items)) : 0;
  const sub = s.paid ? html`<span>จ่ายแล้ววันนี้</span>`
    : isGroup ? html`${dueTag(s.days, groups[s.group] && groups[s.group].due)}${min ? html`<span class="status soon">ขั้นต่ำ ${bahtShort(min)}</span>` : html`<span>${s.items.length} รายการ</span>`}`
    : html`${isCarried(all[0], groups) ? html`<span class="status late">ค้างจากเดือนก่อน</span>` : statusTag(dueStatus(all[0], groups))}${isBundle ? html`<span>${all.length} รายการ</span>` : ''}`;
  const amount = isGroup ? (s.paid ? sum(s.items) : s.amount) : isBundle ? s.amount : s.item.amount;
  const uncounted = isBundle && s.uncounted > 0 && s.uncounted < s.amount ? html`<span>ไม่นับ ${bahtShort(s.uncounted)}</span>` : isExcluded(all[0], groups) ? html`<span class="status off">${EXCLUDED_LABEL}</span>` : '';
  const fresh = paidIds.some((id) => justPaid.has(id));
  const row = html`<div data-key="row" class="row ${s.paid ? 'is-paid' : ''} ${fresh ? 'just-paid' : ''}">
      ${isGroup ? html`<a class="row-mid" href="${href}"><span class="row-name">${name}</span><span class="row-sub">${sub}${uncounted}</span></a>`
        : html`<button type="button" class="row-mid" ${isBundle ? html`data-action="bundle" data-ids="${all.map((i) => i.id).join(',')}" data-name="${name}" aria-label="ดู ${all.length} รายการ ${name}"` : html`data-action="edit" data-id="${s.item.id}" aria-label="แก้ไข ${name}"`}><span class="row-name">${name}</span><span class="row-sub">${sub}${uncounted}</span></button>`}
      <div class="row-amt">${bahtShort(amount)}</div>
      ${payButton(ids, paidIds, name, justPaid)}</div>`;
  return swipeRow(isBundle ? 'b:' + s.key : (isGroup ? (s.excluded ? 'gx:' : 'g:') : 'i:') + (isGroup ? s.group + ':' + s.days : s.item.id), ids, name, row);
}

export function render({ store, sync, justPaid = new Set() }) {
  const { items, groups, history } = store.state;
  const now = new Date();
  const round = roundMonth(history, now);
  // ยอดสรุปนับเฉพาะบิลของเรา ส่วนรายการด้านล่างยังแสดงครบทุกกลุ่ม
  const mine = countedItems(items.filter((i) => !isZero(i)), groups);
  const remaining = sum(mine.filter((i) => !i.paid));
  const total = sum(mine);
  const paidCount = mine.filter((i) => i.paid).length;
  const soon = dueSoon(items, groups, now, 7, startOfDay(now));
  const summaries = groupSummaries(items, groups, now).sort((a, b) => a.excluded - b.excluded || a.allPaid - b.allPaid || b.remaining - a.remaining);
  const ratio = total ? (total - remaining) / total : 0;

  const full = mine.length > 0 && !remaining;

  const top = html`
    <div class="top" data-key="top">${items.length ? eyeButton() : html`<span></span>`}${items.length ? html`<div class="seg view-seg" data-view="${view}" role="group" aria-label="มุมมอง">${[['list', 'รายการ'], ['cal', 'ปฏิทิน']].map(([id, label]) => hx(html`<button type="button" data-action="home-view" data-view="${id}" aria-pressed="${view === id}">${label}</button>`, { key: 'v' + id, cls: 'grow' }))}</div>` : html`<span>${monthLabel(round)}</span>`}
      ${items.length ? html`<button type="button" class="btn-mini ${full ? 'all-paid' : ''}" data-action="close-month" aria-label="ปิดรอบเดือน">ปิดรอบ</button>` : html`<span></span>`}</div>`;

  const summary = items.length ? html`
    <section class="hero" data-key="summary" aria-label="สรุปเดือนนี้">
      ${gauge(ratio, full, html`<div class="soft">${remaining > 0 ? `ยังต้องจ่ายเดือน${monthLabel(round).split(' ')[0]}` : mine.length ? 'จ่ายครบแล้ว' : 'ไม่มีบิลที่นับในยอดรวม'}</div>${bigAmount(remaining)}`)}
      <span class="bubble ${full ? 'is-full' : ''}">${full ? `ครบ ${mine.length} บิล` : `จ่ายแล้ว ${paidCount} จาก ${mine.length} บิล`}</span>
      <div class="hero-foot soft"><span>ทั้งเดือน ${bahtShort(total)}</span>${syncLine(store, sync)}</div>
    </section>`
    : html`<section class="hero" data-key="summary-empty"><div class="group-name">ยังไม่มีบิล</div>
      <div class="hero-foot soft">${syncLine(store, sync)}</div>
      <button type="button" class="bubble" data-action="add">เพิ่มบิลแรก</button></section>`;

  const soonList = soon.length ? html`<h2 class="card-head" data-key="soon-h">ใกล้ครบกำหนด</h2>${soon.map((s) => soonRow(s, store.state, justPaid))}` : '';

  const groupList = summaries.length ? html`<section class="card" data-key="groups">
      ${soonList}<h2 class="card-head" data-key="groups-h">ทุกกลุ่ม</h2>
      ${summaries.map((g) => html`<a class="row ${g.allPaid ? 'is-paid' : ''}" data-key="${'grp:' + g.name}" data-flip href="${groupHref(g.name)}">
        ${logoTile(g.meta.logo, g.name)}
        <span class="row-mid"><span class="row-name">${g.name}</span>
          <span class="row-sub"><span>${!g.items.length ? 'ยังไม่มียอด' : g.allPaid ? 'จ่ายครบแล้ว' : `จ่ายแล้ว ${g.paidCount} จาก ${g.items.length}`}</span>${g.excluded ? html`<span class="status off">${EXCLUDED_LABEL}</span>` : g.uncounted > 0 ? html`<span>ไม่นับอีก ${bahtShort(g.uncounted)}</span>` : ''}</span></span>
        <span class="row-amt">${g.allPaid ? '' : bahtShort(g.remaining)}</span>${raw(ICONS.next)}</a>`)}
    </section>` : '';

  const cal = view === 'cal' && items.length ? calendarView(store.state, now, justPaid) : null;
  return html`<main class="screen" data-key="home">
    <h1 class="sr-only">BillTracker</h1>
    ${syncBanner(store, sync)}
    ${top}
    ${cal ? html`<div class="cal-view view-in" data-key="v-cal">${cal.hero}${cal.page}${cal.list}</div>`
      : html`<div class="cols view-in" data-key="v-list"><div>${summary}</div><div>${groupList}</div></div>`}
  </main>`;
}
