import { html, raw } from '../ui/dom.js';
import { hx } from '../ui/haptics.js';
import { progress } from '../logic/installment.js';
import { cardAmounts, minAbove } from '../logic/card.js';
import { ICONS } from '../ui/icons.js';
import { bahtShort, sum } from '../logic/money.js';
import { dayStatus, dueStatus, groupName, isCarried, payDays, payDue } from '../logic/dates.js';
import { countedItems, isExcluded, isZero, EXCLUDED_LABEL } from '../logic/totals.js';
import { logoTile } from '../ui/logo.js';
import { statusTag, payButton, swipeRow, eyeButton, bigAmount } from './common.js';

function subLine(i, meta, groups) {
  const parts = [];
  if (i.excluded && !meta.excluded) parts.push(html`<span class="status off">${EXCLUDED_LABEL}</span>`);
  if (i.paid) parts.push('จ่ายแล้ว');
  else if (isCarried(i, groups)) parts.push(html`<span class="status late">ค้างจากเดือนก่อน</span>`);
  const pr = progress(i);
  if (pr) parts.push(pr.isLast ? `งวดสุดท้าย ${pr.current}/${pr.total}` : `งวด ${pr.current}/${pr.total} · จบ\u00a0${pr.endLabel}`);
  if (!i.paid && i.due) parts.push(statusTag(dueStatus(i, groups)));
  if (i.note) parts.push(html`<span class="row-note">${i.note}</span>`);
  if (!parts.length) return '';
  return html`<span class="row-sub">${parts.map((p) => (typeof p === 'string' ? html`<span>${p}</span>` : p))}</span>`;
}

const BACK = html`<a class="icon-btn is-float" href="#/" aria-label="กลับหน้าหลัก">${raw(ICONS.back)}</a>`;

export function render({ store, justPaid = new Set(), justAdded = new Set() }, name) {
  const { items, groups } = store.state;
  const list = items.filter((i) => groupName(i) === name);
  const meta = groups[name] || {};
  if (!list.length) {
    return html`<main class="screen" data-key="group-none"><div class="top">${BACK}</div><section class="card"><div class="empty">ไม่พบกลุ่มนี้</div></section></main>`;
  }
  const unpaid = list.filter((i) => !i.paid && !isZero(i));
  const next = unpaid.map((i) => ({ due: payDue(i, groups), days: payDays(i, groups) })).filter((x) => x.due).sort((a, b) => a.days - b.days)[0];
  // ยอดใหญ่คือส่วนที่นับ ถ้าไม่นับทั้งกลุ่มให้แสดงยอดจริงของกลุ่ม
  const excluded = list.every((i) => isExcluded(i, groups));
  const main = excluded ? list : countedItems(list, groups);
  const left = sum(main.filter((i) => !i.paid));
  const uncounted = sum(list) - sum(main);
  const ca = cardAmounts(store.state, name);
  const metaLine = [meta.isCard ? 'บัตรเครดิต' : '', meta.due ? 'ครบกำหนดทุกวันที่ ' + meta.due : '', excluded ? EXCLUDED_LABEL : ''].filter(Boolean).join(' · ');

  const soft = (t) => html`<div class="soft">${t}</div>`;

  return html`<main class="screen" data-key="group">
    <div class="top">${BACK}<span></span><span class="top-end">${eyeButton()}<button type="button" class="icon-btn is-float" data-action="edit-group" data-group="${name}" aria-label="ตั้งค่ากลุ่ม">${raw(ICONS.settings)}</button></span></div>
    <section class="hero is-group">
      <button type="button" class="logo-btn" data-action="edit-group" data-group="${name}" aria-label="เปลี่ยนโลโก้ ${name}">${logoTile(meta.logo, name, 'lg')}</button>
      <h1 class="group-name">${name}</h1>
      ${bigAmount(left)}
      ${soft(`${unpaid.length ? 'ยังต้องจ่าย' : 'จ่ายครบแล้ว'} จาก ${bahtShort(sum(main))}`)}
      ${uncounted > 0 ? soft(`${EXCLUDED_LABEL}อีก ${bahtShort(uncounted)}`) : ''}
      ${metaLine ? soft(metaLine) : ''}
      ${meta.isCard ? html`<div class="hero-foot soft"><span>ยอดเต็ม${ca.fullEst ? ' ~' : ''} ${bahtShort(ca.full)}</span><span class="${unpaid.length && minAbove(store.state, name, sum(list)) ? 'status soon' : ''}">ขั้นต่ำ${ca.minEst ? ' ~' : ''} ${bahtShort(ca.min)}</span></div>` : ''}
      ${next && next.days <= 3 ? html`<span class="bubble">${statusTag(dayStatus(unpaid.filter((i) => payDays(i, groups) === next.days), next.days, next.due, groups))}</span>` : !meta.due ? html`<button type="button" class="bubble" data-action="edit-group" data-group="${name}">ตั้งวันครบกำหนด</button>` : ''}
      ${meta.excluded ? html`<button type="button" class="bubble" data-action="summary-image" data-group="${name}">${raw(ICONS.image)}เซฟรูปสรุป</button>` : ''}
    </section>
    <section class="card" data-key="items">
      <h2 class="card-head">${list.length} รายการ<span>ปัดขวาจ่าย ปัดซ้ายลบ</span></h2>
      ${list.map((i) => swipeRow('i:' + i.id, i.paid || isZero(i) ? [] : [i.id], i.name, html`<div data-key="row" class="row ${i.paid ? 'is-paid' : ''} ${justPaid.has(i.id) ? 'just-paid' : ''} ${justAdded.has(i.id) ? 'just-paid is-new' : ''}">
        <button type="button" class="row-mid" data-action="edit" data-id="${i.id}" aria-label="แก้ไข ${i.name}"><span class="row-name">${i.name}</span>${subLine(i, meta, groups)}</button>
        <div class="row-amt">${bahtShort(i.amount)}</div>
        ${isZero(i) ? '' : payButton(i.paid ? [] : [i.id], [i.id], i.name, justPaid)}</div>`, i.id))}
    </section>
    <div class="foot" data-key="foot">
      ${hx(html`<button type="button" class="btn quiet" data-action="add" data-group="${name}">เพิ่มบิล</button>`, { cls: 'grow', key: 'add' })}
      ${unpaid.length > 1 ? hx(html`<button type="button" class="btn primary" data-action="pay-all" data-group="${name}">จ่ายทั้งหมด</button>`, { cls: 'grow', key: 'payall' }) : ''}
    </div>
  </main>`;
}
