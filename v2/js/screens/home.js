import { html } from '../ui/dom.js';
import { baht, sum } from '../logic/money.js';
import { monthLabel, effectiveDue } from '../logic/dates.js';
import { dueSoon, groupSummaries } from '../logic/priority.js';
import { initials, dueTag, groupHref, previewNotice } from './common.js';
import { syncBanner } from './settings.js';

export function render({ store, sync }) {
  const { items, groups } = store.state;
  const now = new Date();
  const remaining = sum(items.filter((i) => !i.paid));
  const paidCount = items.filter((i) => i.paid).length;
  const soon = dueSoon(items, groups, now);
  const summaries = groupSummaries(items, groups, now).sort((a, b) => (b.remaining > 0) - (a.remaining > 0) || b.remaining - a.remaining);
  const segments = [...items].sort((a, b) => (b.paid ? 1 : 0) - (a.paid ? 1 : 0));

  const summary = html`
    <section class="panel" aria-label="สรุปเดือนนี้">
      <div class="sum-top"><span>${monthLabel(now)}</span></div>
      <div class="sum-big">${baht(remaining)}</div>
      <div class="sum-lbl">${remaining > 0 ? 'ยังต้องจ่ายเดือนนี้' : items.length ? 'จ่ายครบทุกบิลแล้ว' : 'ยังไม่มีบิล'}</div>
      ${items.length ? html`<div class="ribbon" role="img" aria-label="จ่ายแล้ว ${paidCount} จาก ${items.length} บิล">
        ${segments.map((i) => html`<i class="${i.paid ? 'paid' : ''}" style="flex:${Math.max(Number(i.amount) || 0, 1)}"></i>`)}
      </div>` : ''}
      <div class="sum-foot"><span>จ่ายแล้ว <b>${paidCount} จาก ${items.length}</b> รายการ</span><span>ทั้งเดือน <b>${baht(sum(items), { decimals: 0 })}</b></span></div>
    </section>`;

  const soonList = html`
    <div class="sec">ใกล้ครบกำหนด<span>ภายใน 7 วัน</span></div>
    ${soon.length ? html`<div class="list">${soon.map((s) => s.kind === 'group'
      ? html`<a class="row" href="${groupHref(s.group)}"><div class="row-mid"><div class="row-name">${s.group}</div>
          <div class="row-sub">${dueTag(s.days, groups[s.group] && groups[s.group].due)} · ${s.items.length} รายการ</div></div>
          <div class="row-amt">${baht(s.amount, { decimals: 0 })}</div><span class="chev">›</span></a>`
      : html`<a class="row" href="${groupHref(s.item.group || 'ทั่วไป')}"><div class="row-mid"><div class="row-name">${s.item.name}</div>
          <div class="row-sub">${s.item.carry ? html`<span class="tag late">ค้างจากเดือนก่อน</span>` : dueTag(s.days, effectiveDue(s.item, groups))}</div></div>
          <div class="row-amt">${baht(s.item.amount, { decimals: 0 })}</div><span class="chev">›</span></a>`)}</div>`
    : html`<div class="list"><div class="empty">ไม่มีบิลที่ครบกำหนดใน 7 วันนี้<br>ใส่วันครบกำหนดให้บิลหรือกลุ่ม แล้วบิลจะขึ้นที่นี่</div></div>`}`;

  const groupList = html`
    <div class="sec">ทุกกลุ่ม<span>${summaries.length} กลุ่ม</span></div>
    ${summaries.length ? html`<div class="list">${summaries.map((g) => html`
      <a class="row ${g.remaining ? '' : 'is-paid'}" href="${groupHref(g.name)}">
        <span class="gicon" aria-hidden="true">${initials(g.name)}</span>
        <div class="row-mid"><div class="row-name">${g.name}</div>
          <div class="row-sub">${g.remaining ? html`เหลือ ${baht(g.remaining, { decimals: 0 })}` : 'จ่ายครบแล้ว'} · ${g.paidCount}/${g.items.length}</div>
          <div class="mini"><i style="width:${Math.round((g.paidCount / g.items.length) * 100)}%"></i></div></div>
        <span class="chev">›</span></a>`)}</div>`
    : html`<div class="list"><div class="empty">ยังไม่มีบิล</div></div>`}`;

  return html`<main class="screen">
    ${syncBanner(store, sync)}
    ${previewNotice()}
    <div class="cols"><div>${summary}${soonList}</div><div>${groupList}</div></div>
  </main>`;
}
