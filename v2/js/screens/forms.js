// ฟอร์มเพิ่ม/แก้บิล และตั้งค่ากลุ่ม (เปิดเป็น sheet)
import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { slideHtml, wireSlide } from '../ui/slide.js';
import { money } from './common.js';
import { logoTile } from '../ui/logo.js';
import { fileToLogo } from '../ui/image.js';
import { LOGO_ICONS, LOGO_BRANDS, parseLogo } from '../logic/logo.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { parseItemForm, addItem, updateItem, removeItem, restoreItem, groupNames, saveGroup, splitDue, groupDueMonth } from '../logic/items.js';
import { KEYS } from '../store.js';
import { calcInstallment, amountForTerm, PLAN_TYPES } from '../logic/installment.js';
import { EXCLUDED_LABEL, countedItems, isZero } from '../logic/totals.js';
import { cardAmounts, minAbove } from '../logic/card.js';
import { groupName, itemDueDate, dateKey } from '../logic/dates.js';
import { bahtShort, sum } from '../logic/money.js';
import { pressKey, group as groupDigits } from '../logic/amount-input.js';

const num = (n) => Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* จอสัมผัสใช้แป้นตัวเลขของแอป ไม่เปิดแป้นพิมพ์ของเครื่อง */
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export const field = (id, label, input, hint = '') => html`
  <div class="field" data-field="${id}">
    <label for="f-${id}">${label}</label>${input}
    <p class="field-msg" id="m-${id}" aria-live="polite">${hint}</p>
  </div>`;

export function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    out[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return out;
}

/** แสดงข้อความผิดพลาดใต้ช่อง และย้ายโฟกัสไปช่องแรกที่ผิด */
export function showErrors(form, errors, hints = {}) {
  let first = null;
  for (const box of form.querySelectorAll('[data-field]')) {
    const id = box.dataset.field;
    const input = box.querySelector('input, textarea');
    const msg = box.querySelector('.field-msg');
    const err = errors[id];
    box.classList.toggle('invalid', !!err);
    if (input) { input.setAttribute('aria-invalid', err ? 'true' : 'false'); input.setAttribute('aria-describedby', 'm-' + id); }
    if (msg) msg.textContent = err || hints[id] || '';
    if (err && !first) first = input;
  }
  if (first) {
    const details = first.closest('details');
    if (details) details.open = true;
    first.focus();
  }
}

/**
 * เปิดฟอร์มบิล
 * opts.item = บิลที่จะแก้, opts.copy = ทำซ้ำจากบิลนี้เป็นบิลใหม่, opts.group = กลุ่มเริ่มต้นของบิลใหม่
 */
export function openItemForm(ctx, opts = {}) {
  const { store } = ctx;
  const src = opts.item || opts.copy || null;
  const editing = !!opts.item;
  const groups = groupNames(store.state.items);
  const startGroup = src ? (src.group || '') : (opts.group || store.storage.getItem(KEYS.lastGroup) || groups[0] || '');
  const meta = (g) => store.state.groups[g || 'ทั่วไป'] || {};
  const dueHint = (g) => (meta(g).due ? `ว่างไว้ = วันที่ ${meta(g).due} ตามกลุ่ม` : '');
  const groupInfo = (g) => [meta(g).due ? `ครบกำหนดวันที่ ${meta(g).due} ตามกลุ่ม` : '', meta(g).excluded ? `กลุ่มนี้${EXCLUDED_LABEL}` : ''].filter(Boolean).join(' · ');
  const startDue = src && src.due ? dateKey(itemDueDate({ ...src, paid: src.paid && !opts.copy }, store.state.groups)) : '';
  const dueMsg = (date, g) => (date ? `วันที่ ${splitDue(date).due} ของทุกเดือน` : dueHint(g));
  const hasMore = src && (src.total || src.current || src.due || src.note || src.must || src.plan);
  const title = editing ? 'แก้ไขบิล' : opts.copy ? 'ทำซ้ำบิล' : 'เพิ่มบิล';

  let close, form, opened;
  // ปิดทั้งที่กรอกค้างไว้: ให้กลับมากรอกต่อได้จากฟอร์มเดิม
  const state = () => JSON.stringify([readForm(form), ownExcluded]);
  const onClose = (r) => {
    if (r !== null || state() === opened) return;
    toast('ยังไม่ได้บันทึก', { action: 'กรอกต่อ', duration: 8000, onAction: () => {
      const again = openSheet(html`<h2>${title}</h2><div data-slot></div>`, { label: title, focus: '.sheet-close', onClose });
      close = again.close;
      again.sheet.querySelector('[data-slot]').replaceWith(form);
    } });
  };
  const first = openSheet(html`
    <form class="form" novalidate>
      <h2>${title}</h2>
      <div class="field amount-field" data-field="amount">
        <label for="f-amount">ยอดต่อเดือน</label>
        <label class="amount-line"><span aria-hidden="true">฿</span><input id="f-amount" name="amount" inputmode="${TOUCH ? 'none' : 'decimal'}" autocomplete="off" placeholder="0" aria-label="ยอดต่อเดือน (บาท)" value="${src && src.amount ? groupDigits(src.amount) : ''}"></label>
        <p class="field-msg" id="m-amount" aria-live="polite"></p>
      </div>
      ${field('name', 'ชื่อบิล', html`<input id="f-name" name="name" autocomplete="off" placeholder="เช่น ผ่อนหูฟัง" value="${src ? src.name : ''}">`)}
      <div class="field" data-field="group">
        <span class="label" id="l-group">กลุ่ม</span>
        <input type="hidden" name="group" value="${startGroup}">
        <div class="chips scroll" role="radiogroup" aria-labelledby="l-group">
          ${groups.map((g) => html`<button type="button" class="chip" role="radio" aria-checked="${g === startGroup}" data-chip="${g}">${g}</button>`)}
          <button type="button" class="chip add" data-chip-new aria-expanded="false">+ กลุ่มใหม่</button>
        </div>
        <input class="newgroup" name="newgroup" placeholder="ชื่อกลุ่มใหม่ เช่น บัตร KTC" autocomplete="off" hidden>
        <p class="field-msg" data-group-hint>${groupInfo(startGroup)}</p>
      </div>
      <label class="check"><input type="checkbox" name="excluded"> <span data-excluded-label></span></label>
      <details class="more" ${hasMore ? html`open` : ''}>
        <summary>ดูรายละเอียด${raw(ICONS.next)}</summary>
        <div class="more-body">
          <div class="split">
            ${field('current', 'งวดปัจจุบัน', html`<input id="f-current" name="current" inputmode="numeric" value="${src && src.current != null ? src.current : ''}">`)}
            ${field('total', 'งวดทั้งหมด', html`<input id="f-total" name="total" inputmode="numeric" value="${src && src.total != null ? src.total : ''}">`)}
          </div>
          ${calcSection(src && src.plan)}
          ${field('due', 'ครบกำหนด', html`<input id="f-due" name="dueDate" type="date" value="${startDue}">`, dueMsg(startDue, startGroup))}
          ${field('note', 'โน้ต', html`<textarea id="f-note" name="note" rows="3" autocomplete="off" placeholder="เช่น ยอดเต็ม เลขบัญชี หรือวิธีจ่าย">${src ? src.note || '' : ''}</textarea>`)}
          <label class="check"><input type="checkbox" name="must" ${src && src.must ? html`checked` : ''}> บิลจำเป็น</label>
        </div>
      </details>
      ${editing ? html`<button type="button" class="btn ghost-danger" data-form="delete">ลบบิลนี้</button>` : ''}
      <div class="form-foot">
        <div class="keypad" role="group" aria-label="แป้นตัวเลข">${[...'123456789.0x'].map((k) => html`<button type="button" data-num="${k}" ${k === 'x' ? html`aria-label="ลบ"` : k === '.' ? html`aria-label="จุด"` : ''}>${k === 'x' ? raw(ICONS.back) : k}</button>`)}</div>
        <div class="btnrow">
          ${editing ? html`<button type="button" class="btn quiet" data-form="copy">ทำซ้ำ</button>` : ''}
          <button type="submit" class="btn primary">${editing ? 'บันทึก' : 'เพิ่มบิล'}</button>
        </div>
      </div>
    </form>`, { label: title, focus: editing && TOUCH ? '.sheet-close' : '#f-amount', onClose });
  close = first.close;
  form = first.sheet.querySelector('form');
  const groupInput = form.elements.group;
  const newGroup = form.elements.newgroup;
  // กลุ่มที่ไม่นับทั้งกลุ่ม: ล็อกช่องไว้ แต่จำค่าของบิลเองไม่ให้หาย
  const exBox = form.elements.excluded;
  let ownExcluded = !!(src && src.excluded);
  const syncExcluded = () => {
    const byGroup = !!meta(groupInput.value).excluded;
    exBox.disabled = byGroup;
    exBox.checked = byGroup || ownExcluded;
    form.querySelector('[data-excluded-label]').textContent = EXCLUDED_LABEL + (byGroup ? ' (ตั้งไว้ทั้งกลุ่ม)' : '');
  };
  exBox.addEventListener('change', () => { ownExcluded = exBox.checked; });
  syncExcluded();
  const groupHint = form.querySelector('[data-group-hint]');
  const showDue = () => { form.querySelector('#m-due').textContent = dueMsg(form.elements.dueDate.value, groupInput.value); };
  form.elements.dueDate.addEventListener('input', showDue);
  const setGroup = (g) => {
    groupInput.value = g;
    for (const c of form.querySelectorAll('[data-chip]')) c.setAttribute('aria-checked', String(c.dataset.chip === g));
    groupHint.textContent = groupInfo(g);
    syncExcluded();
    showDue();
  };

  form.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chip]');
    if (chip) { newGroup.hidden = true; form.querySelector('[data-chip-new]').setAttribute('aria-expanded', 'false'); setGroup(chip.dataset.chip); return; }
    if (e.target.closest('[data-chip-new]')) {
      newGroup.hidden = false;
      e.target.closest('[data-chip-new]').setAttribute('aria-expanded', 'true');
      setGroup('');
      newGroup.focus();
      return;
    }
    const act = e.target.closest('[data-form]');
    if (!act) return;
    if (act.dataset.form === 'copy') { close(); setTimeout(() => openItemForm(ctx, { copy: opts.item }), 260); }
    if (act.dataset.form === 'delete') {
      let removed = null;
      store.update((st) => { removed = removeItem(st, opts.item.id); });
      close();
      toast(`ลบ "${opts.item.name}" แล้ว`, { action: 'เลิกทำ', duration: 6000, onAction: () => store.update((st) => restoreItem(st, removed)) });
    }
  });
  newGroup.addEventListener('input', () => { groupInput.value = newGroup.value.trim(); groupHint.textContent = ''; syncExcluded(); });
  wireAmount(form, editing);
  const chosen = form.querySelector('.chips.scroll [aria-checked="true"]');
  if (chosen) chosen.parentElement.scrollLeft = chosen.offsetLeft - chosen.parentElement.offsetLeft - 20;
  wireCalc(form);
  opened = state();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const values = { ...readForm(form), excluded: ownExcluded };
    // ไม่ได้เลือกวันใหม่ เก็บค่าเดิมไว้ (เช่น วันที่ 31 ในเดือนที่มี 30 วัน)
    const picked = values.dueDate === startDue ? { due: src && src.due, dueMonth: src && src.dueMonth } : splitDue(values.dueDate);
    const { data, errors } = parseItemForm({ ...values, due: picked.due });
    if (errors) { showErrors(form, errors, { due: dueMsg(values.dueDate, values.group) }); return; }
    const sameGroup = src && groupName(src) === (data.group || 'ทั่วไป');
    data.dueMonth = (data.due ? picked.dueMonth : groupDueMonth(store.state.items, data.group, editing && src.id) || (sameGroup && !src.due ? src.dueMonth : undefined)) || undefined;
    if (data.group) store.storage.setItem(KEYS.lastGroup, data.group);
    let saved;
    store.update((st) => { saved = editing ? updateItem(st, opts.item.id, data) : addItem(st, data); });
    if (ctx.flash) ctx.flash(saved.id);
    close();
    toast(editing ? `บันทึก "${data.name}" แล้ว` : `เพิ่ม "${data.name}" ใน${data.group || 'ทั่วไป'} แล้ว`);
  });
}

/** ช่องยอดเงิน: ความกว้างตามตัวเลข และแป้นตัวเลขบนจอสัมผัส (ซ่อนเมื่อไปพิมพ์ช่องอื่น) */
function wireAmount(form, startHidden) {
  const input = form.elements.amount;
  const line = input.parentElement;
  const fit = () => {
    const commas = (input.value.match(/[,.]/g) || []).length;
    input.style.width = `${Math.max(1, input.value.length - commas * 0.55) + 0.15}ch`;
    line.classList.toggle('is-long', input.value.length > 9);
  };
  const keypad = (on) => form.classList.toggle('kp-off', !on);
  keypad(!startHidden);
  fit();
  input.addEventListener('input', fit);
  input.addEventListener('blur', () => { input.value = groupDigits(input.value); fit(); });
  line.addEventListener('click', () => keypad(true));
  form.addEventListener('focusin', (e) => {
    if (e.target === input) keypad(true);
    else if (e.target.matches('input:not([type=checkbox]), textarea')) keypad(false);
  });
  form.addEventListener('click', (e) => {
    const key = e.target.closest('[data-num]');
    if (!key) return;
    input.value = pressKey(input.value, key.dataset.num);
    input.dispatchEvent(new Event('input'));
    if (form.querySelector('.amount-field.invalid')) showErrors(form, {});
  });
}

/** จ่ายทุกบิลที่ยังไม่จ่ายในกลุ่ม ยืนยันด้วยการเลื่อน */
export function openPayAll(ctx, name, onPay) {
  const unpaid = ctx.store.state.items.filter((i) => groupName(i) === name && !i.paid && !isZero(i));
  if (!unpaid.length) return;
  const total = sum(unpaid);
  const counted = sum(countedItems(unpaid, ctx.store.state.groups));
  const min = minAbove(ctx.store.state, name, sum(ctx.store.state.items.filter((i) => groupName(i) === name)));
  const mixed = counted > 0 && counted < total;
  const { sheet, close } = openSheet(html`
    <h2>จ่ายทั้งหมด</h2>
    <div class="amount ${total >= 1e6 ? 'is-long' : ''}">${money(total)}</div>
    <div class="kv"><span>กลุ่ม</span><b>${name}</b></div>
    <div class="kv"><span>จำนวน</span><b>${unpaid.length} บิล</b></div>
    ${min ? html`<div class="kv"><span>ขั้นต่ำของบัตร</span><b class="status soon">${bahtShort(min)}</b></div>` : ''}
    ${mixed ? html`<div class="kv"><span>นับในยอดรวม</span><b>${bahtShort(counted)}</b></div>
    <div class="kv"><span>${EXCLUDED_LABEL}</span><b>${bahtShort(total - counted)}</b></div>` : ''}
    ${slideHtml('เลื่อนเพื่อจ่าย', `จ่ายทั้งหมด ${bahtShort(total)}`)}`, { label: 'จ่ายทั้งหมด', focus: '.sheet-close' });
  wireSlide(sheet.querySelector('[data-slide]'), {
    doneLabel: 'จ่ายแล้ว',
    onDone: () => setTimeout(() => { close(); onPay(unpaid.map((i) => i.id), name); }, 500),
  });
}

/** บิลที่รวมเป็นแถวเดียวบนหน้าหลัก แตะเพื่อแก้ทีละบิล */
export function openBundle(ctx, name, ids) {
  const items = ctx.store.state.items.filter((i) => ids.includes(i.id));
  const { sheet, close } = openSheet(html`
    <h2>${name}</h2>
    <div>${items.map((i) => html`<button type="button" class="kv" data-id="${i.id}"><span>${i.name}<small>${groupName(i)}</small></span><b>${bahtShort(i.amount)}${raw(ICONS.next)}</b></button>`)}</div>`, { label: name, focus: '.sheet-close' });
  sheet.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    close();
    setTimeout(() => openItemForm(ctx, { item: items.find((i) => i.id === b.dataset.id) }), 260);
  });
}

/** ส่วนคำนวณยอดผ่อนจากยอดเต็ม อยู่ใต้ช่องงวด */
function calcSection(plan) {
  const p = plan || {};
  const type = p.type || 'zero';
  return html`<div class="calc" data-calc>
    <button type="button" class="linkbtn" data-calc-open aria-expanded="${!!plan}" aria-controls="calc-body">${plan ? 'คำนวณจากยอดเต็มอยู่' : 'คำนวณยอดผ่อนจากยอดเต็ม'}</button>
    <div class="calc-body" id="calc-body" ${plan ? '' : html`hidden`}>
      ${field('planPrincipal', 'ยอดเต็ม (บาท)', html`<input id="f-planPrincipal" name="planPrincipal" inputmode="decimal" autocomplete="off" value="${p.principal || ''}">`)}
      <div class="field">
        <span class="label" id="l-plantype">แบบดอกเบี้ย</span>
        <input type="hidden" name="planType" value="${type}">
        <div class="chips" role="radiogroup" aria-labelledby="l-plantype">
          ${Object.entries(PLAN_TYPES).map(([k, v]) => html`<button type="button" class="chip" role="radio" aria-checked="${k === type}" data-plan-type="${k}">${v}</button>`)}
        </div>
      </div>
      <div ${type === 'zero' ? html`hidden` : ''} data-rate-box>
        ${field('planRate', type === 'effective' ? 'อัตราดอกเบี้ย (% ต่อปี)' : 'อัตราดอกเบี้ย (% ต่อเดือน)', html`<input id="f-planRate" name="planRate" inputmode="decimal" autocomplete="off" value="${p.rate || ''}">`, 'ดูได้จากใบแจ้งหนี้หรือแอปธนาคาร')}
      </div>
      <input type="hidden" name="planPer" value="${p.per || ''}">
      <input type="hidden" name="planLast" value="${p.last || ''}">
      <input type="hidden" name="planClear" value="">
      <p class="calc-out" data-calc-out aria-live="polite"></p>
      <div class="btnrow"><button type="button" class="btn quiet" data-calc-use>ใช้ยอดนี้</button>${plan ? html`<button type="button" class="btn quiet" data-calc-clear>เลิกใช้การคำนวณ</button>` : ''}</div>
    </div>
  </div>`;
}

function wireCalc(form) {
  const box = form.querySelector('[data-calc]');
  if (!box) return;
  const el = form.elements;
  const body = box.querySelector('.calc-body');
  const out = box.querySelector('[data-calc-out]');
  const rateBox = box.querySelector('[data-rate-box]');
  let last = null;
  const recalc = () => {
    const type = el.planType.value;
    rateBox.hidden = type === 'zero';
    const lbl = rateBox.querySelector('label');
    if (lbl) lbl.textContent = type === 'effective' ? 'อัตราดอกเบี้ย (% ต่อปี)' : 'อัตราดอกเบี้ย (% ต่อเดือน)';
    if (!el.planPrincipal.value && !el.total.value) { out.textContent = ''; last = null; return; }
    const r = calcInstallment({ principal: String(el.planPrincipal.value).replace(/,/g, ''), months: el.total.value, type, rate: el.planRate.value });
    last = r.error ? null : r;
    out.classList.toggle('err', !!r.error);
    out.textContent = r.error ? (r.error === 'ใส่จำนวนงวดก่อน' ? 'ใส่ "งวดทั้งหมด" ด้านบนก่อน' : r.error)
      : `งวดละ ฿${num(r.per)}${r.last !== r.per ? ` งวดสุดท้าย ฿${num(r.last)}` : ''}${r.interest ? ` ดอกเบี้ยรวม ฿${num(r.interest)}` : ''} (ยอดประมาณ)`;
  };
  box.querySelector('[data-calc-open]').addEventListener('click', (e) => {
    body.hidden = !body.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!body.hidden));
    if (!body.hidden) { recalc(); el.planPrincipal.focus(); }
  });
  box.addEventListener('click', (e) => {
    const t = e.target.closest('[data-plan-type]');
    if (t) {
      el.planType.value = t.dataset.planType;
      for (const c of box.querySelectorAll('[data-plan-type]')) c.setAttribute('aria-checked', String(c === t));
      recalc();
      return;
    }
    if (e.target.closest('[data-calc-use]')) {
      recalc();
      if (!last) { showErrors(form, el.total.value ? { planPrincipal: out.textContent } : { total: 'ใส่จำนวนงวดทั้งหมด' }); return; }
      el.planPer.value = last.per; el.planLast.value = last.last; el.planClear.value = '';
      const cur = parseInt(el.current.value, 10) || 1;
      if (!el.current.value) el.current.value = 1;
      el.amount.value = groupDigits(amountForTerm(last, cur, parseInt(el.total.value, 10)));
      el.amount.dispatchEvent(new Event('input'));
      el.amount.classList.add('filled');
      setTimeout(() => el.amount.classList.remove('filled'), 700);
      out.textContent = `ใส่ยอด ฿${el.amount.value} ให้แล้ว` + (last.last !== last.per && cur < parseInt(el.total.value, 10) ? ` งวดสุดท้ายจะเปลี่ยนเป็น ฿${num(last.last)} เองตอนปิดรอบ` : '');
    }
    if (e.target.closest('[data-calc-clear]')) {
      el.planPer.value = ''; el.planLast.value = ''; el.planClear.value = '1';
      body.hidden = true;
      box.querySelector('[data-calc-open]').setAttribute('aria-expanded', 'false');
      box.querySelector('[data-calc-open]').textContent = 'คำนวณยอดผ่อนจากยอดเต็ม';
    }
  });
  for (const n of ['planPrincipal', 'planRate', 'total']) el[n].addEventListener('input', recalc);
  if (!body.hidden) recalc();
}

/** เลือกโลโก้: ตัวอักษรจากชื่อ ไอคอน แบรนด์ หรือรูปของตัวเอง ค่าอยู่ในช่องซ่อนชื่อ logo */
function logoSection(value, name) {
  const options = [['', 'ตัวอักษร'],
    ...Object.entries(LOGO_ICONS).map(([k, v]) => ['icon:' + k, v.label]),
    ...Object.entries(LOGO_BRANDS).map(([k, v]) => ['brand:' + k, v.label])];
  return html`<div class="logo-field" data-logo-field>
    <input type="hidden" name="logo" value="${value}">
    <button type="button" class="logo-open" data-logo-open aria-expanded="false" aria-controls="logo-pick"><span data-logo-now>${logoTile(value, name, 'lg')}</span><span class="logo-label">เปลี่ยนโลโก้</span></button>
    <div id="logo-pick" hidden>
      <div class="logo-grid" role="group" aria-label="โลโก้">
        ${options.map(([v, label]) => html`<button type="button" data-logo="${v}" aria-pressed="${v === value}" aria-label="${label}">${logoTile(v, name)}</button>`)}
      </div>
      <label class="btn quiet logo-file"><input type="file" accept="image/*" class="sr-only" data-logo-file>ใช้รูปของตัวเอง</label>
      <p class="field-msg" data-logo-msg role="alert"></p>
    </div>
  </div>`;
}

function wireLogo(form) {
  const box = form.querySelector('[data-logo-field]');
  const input = form.elements.logo;
  const msg = box.querySelector('[data-logo-msg]');
  const pick = box.querySelector('#logo-pick');
  const letters = box.querySelector('[data-logo=""]');
  const show = () => {
    box.querySelector('[data-logo-now]').innerHTML = logoTile(input.value, form.elements.name.value, 'lg').toString();
    for (const b of box.querySelectorAll('[data-logo]')) b.setAttribute('aria-pressed', String(b.dataset.logo === input.value));
  };
  box.addEventListener('click', (e) => {
    const open = e.target.closest('[data-logo-open]');
    if (open) { pick.hidden = !pick.hidden; open.setAttribute('aria-expanded', String(!pick.hidden)); }
    const b = e.target.closest('[data-logo]');
    if (b) { input.value = b.dataset.logo; msg.textContent = ''; show(); }
  });
  box.querySelector('[data-logo-file]').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // เลือกรูปเดิมซ้ำได้
    if (!file) return;
    msg.textContent = '';
    try { input.value = await fileToLogo(file); show(); } catch (err) { msg.textContent = err.message; }
  });
  form.elements.name.addEventListener('input', () => { letters.innerHTML = logoTile('', form.elements.name.value).toString(); show(); });
}

/** ตั้งค่ากลุ่ม: โลโก้ ชื่อ วันครบกำหนด บัตรเครดิต ยอดบัตรรอบนี้ */
export function openGroupForm(ctx, name, onRenamed) {
  const { store } = ctx;
  const meta = store.state.groups[name] || {};
  const card = (store.state.finance.cards || {})[name] || {};
  const est = cardAmounts(store.state, name);
  const member = store.state.items.find((i) => groupName(i) === name && !i.due && !i.paid) || { group: name };
  const startDue = meta.due ? dateKey(itemDueDate({ ...member, due: undefined }, store.state.groups)) : '';
  const { sheet, close } = openSheet(html`
    <form class="form" novalidate>
      <h2>ตั้งค่ากลุ่ม</h2>
      ${logoSection(parseLogo(meta.logo) ? meta.logo : '', name)}
      ${field('name', 'ชื่อกลุ่ม', html`<input id="f-name" name="name" autocomplete="off" value="${name}">`, '')}
      ${field('due', 'ครบกำหนด', html`<input id="f-due" name="dueDate" type="date" value="${startDue}">`, 'ใช้กับบิลที่ไม่ได้ตั้งวันเอง')}
      <label class="check"><input type="checkbox" name="excluded" ${meta.excluded ? html`checked` : ''}> ${EXCLUDED_LABEL}ทั้งกลุ่ม</label>
      <label class="check"><input type="checkbox" name="isCard" ${meta.isCard ? html`checked` : ''}> เป็นบัตรเครดิต</label>
      <div class="split card-only" ${meta.isCard ? '' : html`hidden`}>
        ${field('full', 'ยอดเต็มรอบนี้', html`<input id="f-full" name="full" inputmode="decimal" placeholder="${'ประมาณ ' + Math.round(est.estFull).toLocaleString('th-TH')}" value="${card.full || ''}">`)}
        ${field('min', 'ขั้นต่ำ', html`<input id="f-min" name="min" inputmode="decimal" placeholder="${'ประมาณ ' + Math.round(est.estMin).toLocaleString('th-TH')}" value="${card.min || ''}">`)}
      </div>
      <p class="field-msg card-only" ${meta.isCard ? '' : html`hidden`}>ว่างไว้ = ใช้ยอดประมาณ ล้างเมื่อปิดรอบเดือน</p>
      <div class="btnrow"><button type="submit" class="btn primary">บันทึก</button></div>
    </form>`, { label: 'ตั้งค่ากลุ่ม' });
  const form = sheet.querySelector('form');
  wireLogo(form);
  form.elements.isCard.addEventListener('change', (e) => { for (const x of form.querySelectorAll('.card-only')) x.hidden = !e.target.checked; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let result;
    const values = readForm(form);
    Object.assign(values, values.dueDate === startDue ? { due: meta.due } : splitDue(values.dueDate));
    // ตรวจก่อนบันทึก โดยลองกับสำเนา
    const probe = saveGroup(JSON.parse(JSON.stringify(store.state)), name, values);
    if (probe.errors) { showErrors(form, probe.errors); return; }
    store.update((st) => { result = saveGroup(st, name, values); });
    close();
    if (result.name !== name && onRenamed) onRenamed(result.name);
    const m = store.state.groups[result.name] || {};
    toast(m.due ? `บันทึกแล้ว ${result.name} ครบกำหนดทุกวันที่ ${m.due}` : `บันทึก ${result.name} แล้ว`);
  });
}

