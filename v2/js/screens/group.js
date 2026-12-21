import { html } from '../ui/dom.js';
import { baht, sum } from '../logic/money.js';
import { dueDays, effectiveDue, groupName } from '../logic/dates.js';
import { dueTag, payButton } from './common.js';

function subLine(i) {
  const parts = [];
  if (i.paid) parts.push('จ่ายแล้ว');
  else if (i.carry) parts.push(html`<span class="tag late">ค้างจากเดือนก่อน</span>`);
  if (i.total) parts.push(`งวด ${i.current || 0} จาก ${i.total}`);
  if (!i.paid && i.due) parts.push(dueTag(dueDays(i.due), i.due));
  if (i.note) parts.push(i.note);
  if (!parts.length) return '';
  return html`<div class="row-sub">${parts.map((p, k) => (k ? html` · ${p}` : p))}</div>`;
}

export function render({ store }, name) {
  const { items, groups } = store.state;
  const list = items.filter((i) => groupName(i) === name);
  const meta = groups[name] || {};
  if (!list.length) {
    return html`<main class="screen"><a class="back" href="#/">‹ หน้าหลัก</a><div class="list"><div class="empty">ไม่พบกลุ่มนี้</div></div></main>`;
  }
  const unpaid = list.filter((i) => !i.paid);
  const days = unpaid.map((i) => dueDays(effectiveDue(i, groups))).filter((d) => d !== null);
  const card = (store.state.finance.cards || {})[name] || {};
  const metaLine = [meta.isCard ? 'บัตรเครดิต' : '', meta.due ? 'ครบกำหนดทุกวันที่ ' + meta.due : ''].filter(Boolean).join(' · ');

  return html`<main class="screen">
    <a class="back" href="#/">‹ หน้าหลัก</a>
    <section class="panel">
      <div class="sum-top"><span style="font-size:21px;font-weight:700;color:var(--ink)">${name}</span>${days.length ? dueTag(Math.min(...days), meta.due) : ''}</div>
      ${metaLine ? html`<div class="sum-lbl">${metaLine}</div>` : ''}
      <div class="sum-big" style="font-size:30px;margin-top:8px">${baht(sum(unpaid))}</div>
      <div class="sum-lbl">ยังต้องจ่าย จากทั้งกลุ่ม ${baht(sum(list))}</div>
      ${meta.isCard && (card.full || card.min) ? html`<div class="sum-foot" style="margin-top:10px"><span>ยอดเต็ม <b>${baht(card.full, { decimals: 0 })}</b></span><span>ขั้นต่ำ <b>${baht(card.min, { decimals: 0 })}</b></span></div>` : ''}
      ${unpaid.length > 1 ? html`<div class="headbtns"><button type="button" class="btn pay-all" data-action="pay" data-ids="${unpaid.map((i) => i.id).join(',')}" data-name="${name}">${meta.isCard ? 'จ่ายทั้งบัตร' : 'จ่ายทั้งกลุ่ม'} ${baht(sum(unpaid), { decimals: 0 })}</button></div>` : ''}
    </section>
    <div class="sec">${list.length} รายการ<span>ปัดขวาหรือกด "จ่าย"</span></div>
    <div class="list">${list.map((i) => {
      const row = html`<div class="row ${i.paid ? 'is-paid' : ''}">
        <div class="row-mid"><div class="row-name">${i.name}</div>${subLine(i)}</div>
        <div class="row-amt">${baht(i.amount)}</div>
        ${payButton(i.paid ? [] : [i.id], [i.id], i.name)}</div>`;
      return i.paid ? row : html`<div class="swipe" data-swipe="${i.id}" data-name="${i.name}"><div class="swipe-bg" aria-hidden="true">✓ จ่าย</div>${row}</div>`;
    })}</div>
  </main>`;
}
