import { html } from '../ui/dom.js';
import { hx } from '../ui/haptics.js';
import { progress } from '../logic/installment.js';
import { cardAmounts } from '../logic/card.js';
import { baht, sum } from '../logic/money.js';
import { dueDays, effectiveDue, groupName } from '../logic/dates.js';
import { countedItems, isExcluded, EXCLUDED_LABEL } from '../logic/totals.js';
import { logoTile } from '../ui/logo.js';
import { dueTag, payButton, swipeRow, eyeButton } from './common.js';

function subLine(i, meta) {
  const parts = [];
  if (i.excluded && !meta.excluded) parts.push(html`<span class="tag off">${EXCLUDED_LABEL}</span>`);
  if (i.paid) parts.push('จ่ายแล้ว');
  else if (i.carry) parts.push(html`<span class="tag late">ค้างจากเดือนก่อน</span>`);
  const pr = progress(i);
  if (pr) parts.push(pr.isLast ? `งวดสุดท้าย ${pr.current}/${pr.total}` : `งวด ${pr.current}/${pr.total} · จบ\u00a0${pr.endLabel}`);
  if (!i.paid && i.due) parts.push(dueTag(dueDays(i.due), i.due));
  if (i.note) parts.push(i.note);
  if (!parts.length) return '';
  return html`<span class="row-sub">${parts.map((p) => (typeof p === 'string' ? html`<span>${p}</span>` : p))}</span>`;
}

export function render({ store, justPaid = new Set(), justAdded = new Set() }, name) {
  const { items, groups } = store.state;
  const list = items.filter((i) => groupName(i) === name);
  const meta = groups[name] || {};
  if (!list.length) {
    return html`<main class="screen"><a class="back" href="#/">‹ หน้าหลัก</a><div class="list"><div class="empty">ไม่พบกลุ่มนี้</div></div></main>`;
  }
  const unpaid = list.filter((i) => !i.paid);
  const next = unpaid.map((i) => effectiveDue(i, groups)).filter(Boolean).map((due) => ({ due, days: dueDays(due) })).sort((a, b) => a.days - b.days)[0];
  // ยอดใหญ่คือส่วนที่นับ ถ้าไม่นับทั้งกลุ่มให้แสดงยอดจริงของกลุ่ม
  const excluded = list.every((i) => isExcluded(i, groups));
  const main = excluded ? list : countedItems(list, groups);
  const left = sum(main.filter((i) => !i.paid));
  const uncounted = sum(list) - sum(main);
  const ca = cardAmounts(store.state, name);
  const metaLine = [meta.isCard ? 'บัตรเครดิต' : '', meta.due ? 'ครบกำหนดทุกวันที่ ' + meta.due : '', excluded ? EXCLUDED_LABEL : ''].filter(Boolean).join(' · ');

  return html`<main class="screen" data-key="group">
    <a class="back" href="#/">‹ หน้าหลัก</a>
    <section class="panel">
      <div class="sum-top"><button type="button" class="logo-btn" data-action="edit-group" data-group="${name}" aria-label="เปลี่ยนโลโก้ ${name}">${logoTile(meta.logo, name)}</button><h1 class="panel-title">${name}</h1>${next ? dueTag(next.days, next.due) : ''}</div>
      ${metaLine ? html`<div class="sum-lbl">${metaLine}</div>` : ''}
      <div class="amount-row"><div class="amount-lg" data-count="${left}">${baht(left)}</div>${eyeButton()}</div>
      <div class="sum-lbl">${excluded ? 'ยังไม่จ่าย' : 'ยังต้องจ่าย'} จาก ${baht(sum(main))}</div>
      ${uncounted > 0 ? html`<div class="sum-lbl">${EXCLUDED_LABEL}อีก ${baht(uncounted)}</div>` : ''}
      ${meta.isCard ? html`<div class="sum-foot"><span>ยอดเต็ม${ca.fullEst ? ' ~' : ''} <b>${baht(ca.full, { decimals: 0 })}</b></span><span>ขั้นต่ำ${ca.minEst ? ' ~' : ''} <b>${baht(ca.min, { decimals: 0 })}</b></span></div>` : ''}
      <div class="headbtns">${unpaid.length > 1 ? hx(html`<button type="button" class="btn pay-all" data-action="pay" data-ids="${unpaid.map((i) => i.id).join(',')}" data-name="${name}">จ่ายทั้งหมด</button>`, { cls: 'grow', key: 'payall' }) : ''}<button type="button" class="btn quiet" data-action="edit-group" data-group="${name}">ตั้งค่ากลุ่ม</button></div>
    </section>
    ${!meta.due ? html`<button type="button" class="hintrow" data-action="edit-group" data-group="${name}">ยังไม่มีวันครบกำหนด <span>ตั้งวันที่</span></button>` : ''}
    <div class="sec">${list.length} รายการ<span>ปัดขวาจ่าย ปัดซ้ายลบ</span></div>
    <div class="list" data-key="items">${list.map((i) => swipeRow('i:' + i.id, i.paid ? [] : [i.id], i.name, html`<div data-key="row" class="row ${i.paid ? 'is-paid' : ''} ${justPaid.has(i.id) ? 'just-paid' : ''} ${justAdded.has(i.id) ? 'just-paid is-new' : ''}">
        <button type="button" class="row-mid" data-action="edit" data-id="${i.id}" aria-label="แก้ไข ${i.name}"><span class="row-name">${i.name}</span>${subLine(i, meta)}</button>
        <div class="row-amt">${baht(i.amount)}</div>
        ${payButton(i.paid ? [] : [i.id], [i.id], i.name, justPaid)}</div>`, i.id))}</div>
    <button type="button" class="fab" data-action="add" data-group="${name}">+ เพิ่มบิล</button>
  </main>`;
}
