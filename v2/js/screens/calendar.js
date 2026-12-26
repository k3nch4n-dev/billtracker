import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { hx } from '../ui/haptics.js';
import { logoTile } from '../ui/logo.js';
import { reducedMotion } from '../ui/morph.js';
import { paper, spring } from '../ui/paper.js';
import { bahtShort, sum } from '../logic/money.js';
import { TH_MONTHS, TH_MONTHS_SHORT, dayStatus, isCarried, isCharged } from '../logic/dates.js';
import { calendar, monthGrid } from '../logic/calendar.js';
import { isExcluded } from '../logic/totals.js';
import { bigAmount, groupHref, payButton, swipeRow } from './common.js';

const WEEK = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
const DAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const dm = (d) => `${DAY[d.getDay()]} ${d.getDate()} ${TH_MONTHS_SHORT[d.getMonth()]}`;

let month = null;  // เดือนที่เปิดอยู่ null = เดือนของบิลถัดไป
let picked = null; // offset ของวันที่แตะ, 'none' = บิลที่ยังไม่ใส่วัน, null = ให้เลือกวันถัดไปเอง
let range = { first: 0, last: 0, shown: 0 };

// จอกว้างมีที่พอ: แสดงบิลทั้งเดือน แตะวันเพื่อดูเฉพาะวันนั้น แตะซ้ำเพื่อกลับ
const wide = globalThis.matchMedia ? matchMedia('(min-width: 960px)') : { matches: false, addEventListener() {} }; // ไม่มีตอนรันเทสต์
export function onWideChange(render) { wide.addEventListener('change', () => { picked = null; render(); }); }

export function pickDay(v) {
  const p = v === 'none' ? v : Number(v);
  picked = wide.matches && picked === p ? null : p;
}

let turn = null; // แผ่นที่กำลังพลิกอยู่

/** เริ่มพลิก: เดือนถัดไปแผ่นเก่าม้วนขึ้น เดือนก่อนแผ่นเก่าม้วนกลับลงมาทับ */
function beginTurn(step, render) {
  if (turn) turn.finish(true);
  const from = range.shown, to = from + step;
  if (to < range.first || to > range.last) return null;
  const pad = document.querySelector('.cal-pad'), page = pad.querySelector('.cal-page');
  const old = page.cloneNode(true);
  month = to; picked = null;
  render();
  if (reducedMotion()) return null;
  let under = null, stop = () => {};
  if (step < 0) { under = old; under.classList.add('is-under'); under.inert = true; pad.append(under); }
  const sheet = paper(step > 0 ? old : page, pad);
  const t = {
    p: 0,
    // p นับตามการพลิกของผู้ใช้ ไปเดือนก่อนคือเล่นกลับด้าน
    set(p) { t.p = p; sheet.set(step > 0 ? p : 1 - p); },
    finish(ok) {
      stop(); sheet.remove(); if (under) under.remove(); turn = null;
      if (!ok) { month = from; picked = null; render(); }
    },
    go(ok, velocity = 0) { stop = spring(t.p, ok ? 1 : 0, velocity, t.set, () => t.finish(ok)); },
  };
  t.set(0);
  turn = t;
  return t;
}

export function turnMonth(step, render) { const t = beginTurn(step, render); if (t) t.go(true, .6); }

/** ลากปฏิทินซ้ายขวา กระดาษตามนิ้ว ปล่อยแล้วพลิกต่อหรือกลับเอง */
export function enableTurn(root, render) {
  let d = null;
  root.addEventListener('pointerdown', (e) => {
    const pad = e.isPrimary && e.pointerType !== 'mouse' && !e.target.closest('.cal-title .hxw') && e.target.closest('.cal-pad');
    d = pad ? { pad, id: e.pointerId, x: e.clientX, y: e.clientY, t: null, last: 0, at: 0, v: 0 } : null;
  });
  root.addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.t) {
      if (Math.abs(dx) < 10) return;
      if (Math.abs(dx) < 1.4 * Math.abs(e.clientY - d.y)) { d = null; return; }
      d.step = dx < 0 ? 1 : -1;
      d.pad.setPointerCapture(d.id);
      d.t = beginTurn(d.step, render);
      if (!d.t) { d = null; return; }
      d.x = e.clientX; d.at = e.timeStamp;
      return;
    }
    if (turn !== d.t) { d = null; return; }
    const p = Math.min(1, Math.max(0, -dx * d.step / 260));
    const dt = (e.timeStamp - d.at) / 1000;
    if (dt > 0) d.v = .6 * d.v + .4 * (p - d.last) / dt;
    d.last = p; d.at = e.timeStamp;
    d.t.set(p);
  });
  const end = (e) => {
    if (!d || e.pointerId !== d.id) return;
    if (d.t && turn === d.t) {
      const v = e.timeStamp - d.at > 80 ? 0 : Math.max(-6, Math.min(6, d.v));
      d.t.go(e.type === 'pointerup' && d.t.p + v * .2 > .35, v);
    }
    d = null;
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
}

function cell(date, cal, shown, today, groups, sel) {
  const n = date.getDate();
  const out = date.getMonth() !== shown % 12;
  const isToday = date.toDateString() === today.toDateString();
  const key = 'd' + date.getMonth() + '-' + n;
  const d = !out && cal.days.find((x) => x.date.toDateString() === date.toDateString());
  if (!d) return html`<div class="cal-day ${out ? 'is-out' : ''} ${isToday ? 'is-today' : ''}" data-key="${key}"><span>${n}</span></div>`;
  const names = [...new Set(d.rows.map((r) => r.group))];
  return html`<button type="button" class="cal-day has-bill ${d.paid ? 'is-paid' : ''} ${d.late ? 'is-late' : ''} ${isToday ? 'is-today' : ''}" data-key="${key}" data-action="cal-day" data-day="${d.offset}"
    aria-pressed="${sel === d.offset}" aria-label="${dm(d.date)} ${d.items.length} บิล ${d.paid ? 'จ่ายแล้ว' : d.late ? 'เลยกำหนด' : ''}">
    <span class="cal-tile ${n % 2 ? '' : 'tilt'}">${names[1] ? logoTile((groups[names[1]] || {}).logo, names[1], 'back') : ''}${logoTile((groups[names[0]] || {}).logo, names[0])}</span><span class="cal-num">${n}</span></button>`;
}

function billRow(r, date, groups, justPaid, withDate = false) {
  const one = r.items.length === 1 && r.items[0];
  const unpaid = r.items.filter((i) => !i.paid);
  const ids = unpaid.map((i) => i.id), paidIds = r.items.filter((i) => i.paid).map((i) => i.id);
  const name = one ? one.name : r.group;
  const inner = html`<span class="row-name">${name}</span><span class="row-sub"><span>${[withDate ? dm(date) : '', one ? (withDate ? '' : r.group) : `${r.items.length} บิล`, unpaid.some((i) => isCarried(i, groups)) ? 'ค้าง' : unpaid.length && unpaid.every((i) => isCharged(i, groups)) ? 'ตัดบัตรแล้ว' : '', r.excluded ? 'ไม่นับ' : ''].filter(Boolean).join(' · ')}</span></span>`;
  const mid = one ? html`<button type="button" class="row-mid" data-action="edit" data-id="${one.id}" aria-label="แก้ไข ${name}">${inner}</button>`
    : html`<a class="row-mid" href="${groupHref(r.group)}">${inner}</a>`;
  const row = html`<div data-key="row" class="row ${ids.length ? '' : 'is-paid'} ${paidIds.some((id) => justPaid.has(id)) ? 'just-paid' : ''}">
    ${logoTile((groups[r.group] || {}).logo, r.group)}${mid}<div class="row-amt">${bahtShort(sum(ids.length ? unpaid : r.items))}</div>${date ? payButton(ids, paidIds, name, justPaid) : ''}</div>`;
  return swipeRow((date ? 'c' + date.getTime() : 'u') + r.key, date ? ids : [], name, row);
}

/** มุมมองปฏิทินของหน้าหลัก คืน { hero, page, list } */
export function calendarView({ items, groups }, now, justPaid) {
  const cal = calendar(items, groups, now);
  const shown = Math.min(cal.last, Math.max(cal.first, month ?? cal.start));
  month = shown; // จ่ายบิลสุดท้ายของเดือนแล้วปฏิทินไม่กระโดดหนี
  range = { first: cal.first, last: cal.last, shown };
  const inMonth = cal.days.filter((d) => d.month === shown);
  const none = picked === 'none' && cal.undated.items.length > 0;
  const chosen = none ? null : inMonth.find((d) => d.offset === picked);
  const whole = wide.matches && !none && !chosen;
  const day = none || whole ? null : chosen || inMonth.find((d) => !d.paid) || inMonth[0];
  if (day) picked = day.offset;
  const mine = inMonth.flatMap((d) => d.items).filter((i) => !i.paid && !isExcluded(i, groups));
  const due = sum(mine);
  const arrow = (step, label, off) => hx(html`<button type="button" class="cal-nav ${step < 0 ? 'prev' : ''}" data-action="cal-month" data-step="${step}" aria-label="${label}" ${off ? raw('disabled') : ''}>${raw(ICONS.next)}</button>`, { key: 'nav' + step });
  const when = !day || day.paid ? null : day.carry ? { tone: 'late', text: 'มีบิลค้าง' } : day.offset < 0 && !day.late ? null : dayStatus(day.items.filter((i) => !i.paid), day.offset, null, groups, now);
  const list = none ? cal.undated.rows.map((r) => billRow(r, null, groups, justPaid)) : day ? day.rows.map((r) => billRow(r, day.date, groups, justPaid)) : '';
  const all = inMonth.flatMap((d) => d.rows.map((r) => ({ r, d, paid: r.items.every((i) => i.paid) })));
  const part = (paid) => all.filter((x) => x.paid === paid).map((x) => billRow(x.r, x.d.date, groups, justPaid, true));
  const [todo, done] = [part(false), part(true)];
  const monthRows = html`${todo.length ? html`<h2 class="card-head" data-key="todo">ต้องจ่าย</h2>${todo}` : ''}${done.length ? html`<h2 class="card-head" data-key="done">จ่ายแล้ว</h2>${done}` : ''}${all.length ? '' : html`<h2 class="card-head" data-key="todo">ไม่มีบิลเดือนนี้</h2>`}`;
  return {
    hero: html`<section class="hero cal-hero" data-key="cal-hero">${bigAmount(due)}<div class="soft">${due ? 'ต้องจ่ายใน' : 'จ่ายครบแล้วใน'}${TH_MONTHS[shown % 12]}${due ? html`<span class="cal-count"> · ${mine.length} บิล</span>` : ''}</div></section>`,
    page: html`<section class="cal" data-key="cal" aria-label="ปฏิทินบิล"><div class="cal-pad" data-key="pad">
        <div class="cal-page" data-key="page">
          <div class="cal-title"><h2 aria-live="polite">${TH_MONTHS[shown % 12]} <span>${Math.floor(shown / 12) + 543}</span></h2>${arrow(-1, 'เดือนก่อน', shown <= cal.first)}${arrow(1, 'เดือนถัดไป', shown >= cal.last)}</div>
          <div class="cal-week" aria-hidden="true">${WEEK.map((w) => html`<span>${w}</span>`)}</div>
          <div class="cal-grid">${monthGrid(shown).map((d) => cell(d, cal, shown, now, groups, none || whole ? null : picked))}</div>
        </div>
        <div class="cal-rings" data-key="rings" aria-hidden="true">${Array.from({ length: 12 }, () => html`<i></i>`)}</div>
      </div></section>`,
    list: html`<section class="cal-list" data-key="cal-list">
      ${whole ? monthRows : html`<h2 class="card-head" data-key="day">${none ? 'ยังไม่ใส่วันครบกำหนด' : day ? dm(day.date) : 'ไม่มีบิลเดือนนี้'}<span class="${when ? when.tone : ''}">${when ? when.text.split(' · ')[0] : ''}</span></h2>
      ${list}`}
      ${cal.undated.items.length && !none ? html`<button type="button" class="kv cal-none" data-key="undated" data-action="cal-day" data-day="none"><span>ยังไม่ใส่วันครบกำหนด</span><b>${cal.undated.items.length} บิล${raw(ICONS.next)}</b></button>` : ''}
    </section>`,
  };
}
