// ฟอร์มเพิ่ม/แก้บิล และตั้งค่ากลุ่ม (เปิดเป็น sheet)
import { html } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { groupName } from '../logic/dates.js';
import { parseItemForm, addItem, updateItem, removeItem, restoreItem, groupNames, saveGroup } from '../logic/items.js';
import { KEYS } from '../store.js';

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
  const dueHint = (g) => (meta(g).due ? `ว่างไว้ = ใช้วันที่ ${meta(g).due} ของกลุ่ม ${g}` : 'ว่างไว้ถ้าไม่มีวันครบกำหนด');
  const hasMore = src && (src.total || src.current || src.due || src.note || src.must);
  const title = editing ? 'แก้ไขบิล' : opts.copy ? 'ทำซ้ำบิล' : 'เพิ่มบิล';

  const { sheet, close } = openSheet(html`
    <form class="form" novalidate>
      <h2>${title}</h2>
      <div class="field amount-field" data-field="amount">
        <label for="f-amount">ยอดต่อเดือน (บาท)</label>
        <input id="f-amount" name="amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${src && src.amount ? src.amount : ''}">
        <p class="field-msg" id="m-amount" aria-live="polite"></p>
      </div>
      ${field('name', 'ชื่อบิล', html`<input id="f-name" name="name" autocomplete="off" placeholder="เช่น ผ่อนหูฟัง" value="${src ? src.name : ''}">`)}
      <div class="field" data-field="group">
        <span class="label" id="l-group">กลุ่ม</span>
        <input type="hidden" name="group" value="${startGroup}">
        <div class="chips" role="radiogroup" aria-labelledby="l-group">
          ${groups.map((g) => html`<button type="button" class="chip" role="radio" aria-checked="${g === startGroup}" data-chip="${g}">${g}</button>`)}
          <button type="button" class="chip add" data-chip-new aria-expanded="false">+ กลุ่มใหม่</button>
        </div>
        <input class="newgroup" name="newgroup" placeholder="ชื่อกลุ่มใหม่ เช่น บัตร KTC" autocomplete="off" hidden>
        <p class="field-msg" data-group-hint>${meta(startGroup).due ? `ครบกำหนดวันที่ ${meta(startGroup).due} ตามกลุ่ม` : ''}</p>
      </div>
      <details class="more" ${hasMore ? html`open` : ''}>
        <summary>รายละเอียดเพิ่มเติม<span>งวดผ่อน วันครบกำหนด โน้ต</span></summary>
        <div class="more-body">
          <div class="split">
            ${field('current', 'งวดปัจจุบัน', html`<input id="f-current" name="current" inputmode="numeric" value="${src && src.current != null ? src.current : ''}">`)}
            ${field('total', 'งวดทั้งหมด', html`<input id="f-total" name="total" inputmode="numeric" value="${src && src.total != null ? src.total : ''}">`)}
          </div>
          ${field('due', 'ครบกำหนดวันที่', html`<input id="f-due" name="due" inputmode="numeric" placeholder="1–31" value="${src && src.due ? src.due : ''}">`, dueHint(startGroup))}
          ${field('note', 'โน้ต', html`<input id="f-note" name="note" autocomplete="off" value="${src ? src.note || '' : ''}">`)}
          <label class="check"><input type="checkbox" name="must" ${src && src.must ? html`checked` : ''}> บิลจำเป็น เช่น น้ำ ไฟ ประกัน</label>
        </div>
      </details>
      <div class="btnrow">
        ${editing ? html`<button type="button" class="btn quiet" data-form="copy">ทำซ้ำ</button>` : ''}
        <button type="submit" class="btn primary">${editing ? 'บันทึก' : 'เพิ่มบิล'}</button>
      </div>
      ${editing ? html`<button type="button" class="btn ghost-danger" data-form="delete">ลบบิลนี้</button>` : ''}
    </form>`, { label: title });

  const form = sheet.querySelector('form');
  const groupInput = form.elements.group;
  const newGroup = form.elements.newgroup;
  const groupHint = form.querySelector('[data-group-hint]');
  const setGroup = (g) => {
    groupInput.value = g;
    for (const c of form.querySelectorAll('[data-chip]')) c.setAttribute('aria-checked', String(c.dataset.chip === g));
    groupHint.textContent = meta(g).due ? `ครบกำหนดวันที่ ${meta(g).due} ตามกลุ่ม` : '';
    const dueMsg = form.querySelector('#m-due');
    if (dueMsg && !form.querySelector('[data-field="due"]').classList.contains('invalid')) dueMsg.textContent = dueHint(g);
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
  newGroup.addEventListener('input', () => { groupInput.value = newGroup.value.trim(); groupHint.textContent = ''; });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const values = readForm(form);
    const { data, errors } = parseItemForm(values);
    if (errors) { showErrors(form, errors, { due: dueHint(values.group) }); return; }
    if (data.group) store.storage.setItem(KEYS.lastGroup, data.group);
    let saved;
    store.update((st) => { saved = editing ? updateItem(st, opts.item.id, data) : addItem(st, data); });
    if (ctx.flash) ctx.flash(saved.id);
    close();
    toast(editing ? `บันทึก "${data.name}" แล้ว` : `เพิ่ม "${data.name}" ใน${data.group || 'ทั่วไป'} แล้ว`);
  });
}

/** ตั้งค่ากลุ่ม: ชื่อ วันครบกำหนด บัตรเครดิต ยอดบัตรรอบนี้ */
export function openGroupForm(ctx, name, onRenamed) {
  const { store } = ctx;
  const meta = store.state.groups[name] || {};
  const card = (store.state.finance.cards || {})[name] || {};
  const count = store.state.items.filter((i) => groupName(i) === name).length;
  const { sheet, close } = openSheet(html`
    <form class="form" novalidate>
      <h2>ตั้งค่ากลุ่ม</h2>
      ${field('name', 'ชื่อกลุ่ม', html`<input id="f-name" name="name" autocomplete="off" value="${name}">`, `เปลี่ยนชื่อแล้วบิลทั้ง ${count} รายการจะย้ายตามไป`)}
      ${field('due', 'ครบกำหนดทุกวันที่', html`<input id="f-due" name="due" inputmode="numeric" placeholder="1–31" value="${meta.due || ''}">`, 'บิลในกลุ่มที่ไม่ได้ตั้งวันเอง จะใช้วันนี้')}
      <label class="check"><input type="checkbox" name="isCard" ${meta.isCard ? html`checked` : ''}> กลุ่มนี้เป็นบัตรเครดิต (เปิดตัวช่วยจ่ายบัตร)</label>
      <div class="split card-only" ${meta.isCard ? '' : html`hidden`}>
        ${field('full', 'ยอดเต็มรอบนี้', html`<input id="f-full" name="full" inputmode="decimal" value="${card.full || ''}">`)}
        ${field('min', 'ขั้นต่ำ', html`<input id="f-min" name="min" inputmode="decimal" value="${card.min || ''}">`)}
      </div>
      <div class="btnrow"><button type="submit" class="btn primary">บันทึก</button></div>
    </form>`, { label: 'ตั้งค่ากลุ่ม' });
  const form = sheet.querySelector('form');
  form.elements.isCard.addEventListener('change', (e) => { form.querySelector('.card-only').hidden = !e.target.checked; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let result;
    const values = readForm(form);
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

