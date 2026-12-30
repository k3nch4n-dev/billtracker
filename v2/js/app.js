// จุดเริ่มของแอป: โหลดข้อมูล ตั้งซิงก์ และสลับหน้าตาม #/...
import { createStore, KEYS } from './store.js';
import { createSync } from './sync.js';
import { createPush } from './push.js';
import { ask } from './ui/sheet.js';
import { toast } from './ui/toast.js';
import { html, raw } from './ui/dom.js';
import { ICONS } from './ui/icons.js';
import { enableSwipe } from './ui/swipe.js';
import { hx, forwardHaptic } from './ui/haptics.js';
import { morph, tweenCounts, reducedMotion } from './ui/morph.js';
import { payBills, undoPay } from './logic/pay.js';
import { removeItem, restoreItem } from './logic/items.js';
import { previewClose, closeMonth } from './logic/month.js';
import { clearStatementAmounts } from './logic/card.js';
import { countedItems, isZero, EXCLUDED_LABEL } from './logic/totals.js';
import { monthLabel, roundMonth } from './logic/dates.js';
import { baht, sum, setMasked, isMasked } from './logic/money.js';
import { openItemForm, openGroupForm, openPayAll, openBundle } from './screens/forms.js';
import { openSyncForm, openShareSync, takeSetupFromUrl, applySetupFromLink, saveBackupFile, copyBackup, openRestoreForm, openFinanceForm, openPayoffForm, openDebtForm, openMonth } from './screens/more-forms.js';
import { openSummaryImage } from './screens/summary.js';
import { money } from './screens/common.js';
import * as home from './screens/home.js';
import { pickDay, turnMonth, enableTurn, onWideChange } from './screens/calendar.js';
import * as group from './screens/group.js';
import * as history from './screens/history.js';
import * as finance from './screens/finance.js';
import * as settings from './screens/settings.js';

try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* ไม่รองรับ */ }

const store = createStore(localStorage);
setMasked(localStorage.getItem(KEYS.hideAmounts) === '1');
home.setView(localStorage.getItem(KEYS.homeView));
applyTheme(localStorage.getItem(KEYS.theme) || 'auto');

const sync = createSync(store, {
  onState: () => render(),
  askConflict: async () => ask({
    title: 'ใช้ข้อมูลฝั่งไหน',
    body: 'แก้ไว้ทั้งในเครื่องและบน GitHub อีกฝั่งจะถูกสำรองไว้',
    actions: [{ id: 'remote', label: 'ใช้ของ GitHub' }, { id: 'local', label: 'ใช้ของเครื่องนี้', style: 'primary' }],
  }),
});
const push = createPush(store, { onChange: () => render() });
store.subscribe((reason) => { if (reason === 'local') sync.schedule(); render(); });

const TABS = [
  { path: '/', label: 'หน้าหลัก', icon: 'home' },
  { path: '/history', label: 'ประวัติ', icon: 'history' },
  { path: '/finance', label: 'การเงิน', icon: 'finance' },
  { path: '/settings', label: 'ตั้งค่า', icon: 'settings' },
];

function route() {
  const path = decodeURIComponent((location.hash || '#/').slice(1)) || '/';
  if (path.startsWith('/group/')) return { tab: '/', view: (ctx) => group.render(ctx, path.slice(7)), key: path };
  const map = { '/history': history, '/finance': finance, '/settings': settings };
  return { tab: map[path] ? path : '/', view: (ctx) => (map[path] || home).render(ctx), key: path };
}

let lastKey = null;
// id ที่เพิ่งกดจ่าย: ใช้เล่นอนิเมชัน ✓ และไฮไลต์แถวครั้งเดียว
const justPaid = new Set();
const justAdded = new Set();
const flash = (id) => { justAdded.add(id); render(); setTimeout(() => justAdded.delete(id), 900); };
const formCtx = { store, flash, sync, push };
function render() {
  const r = route();
  const ctx = { store, sync, push, justPaid, justAdded };
  const tab = (t) => hx(html`<a href="#${t.path}" ${r.tab === t.path ? html`aria-current="page"` : ''}>${raw(ICONS[t.icon])}<span>${t.label}</span></a>`, { key: 'tab' + t.path });
  const add = hx(html`<button type="button" class="add" data-action="add" aria-label="เพิ่มบิล">${raw(ICONS.plus)}<span aria-hidden="true">เพิ่มบิล</span></button>`, { cls: 'is-add', key: 'add' });
  const tabs = html`<nav class="tabbar" aria-label="เมนูหลัก">${TABS.slice(0, 2).map(tab)}${add}${TABS.slice(2).map(tab)}</nav>`;
  const app = document.getElementById('app');
  const changedScreen = r.key !== lastKey;
  if (changedScreen) app.innerHTML = html`${r.view(ctx)}${tabs}`.toString();
  else morph(app, html`${r.view(ctx)}${tabs}`.toString());
  tweenCounts(app, (n) => money(n));
  if (changedScreen) { window.scrollTo(0, 0); lastKey = r.key; }
}

function applyTheme(v) {
  if (v === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', v);
}

const UNDO_MS = 6000;

function pay(ids, paid = true, name = '') {
  let done = { before: [] };
  if (paid) { ids.forEach((id) => justPaid.add(id)); setTimeout(() => ids.forEach((id) => justPaid.delete(id)), 900); }
  store.update((st) => { done = payBills(st, ids, paid); });
  const n = done.before.length;
  if (!n) return;
  const label = n === 1 && !name ? '1 รายการ' : n === 1 ? `"${name}"` : `${name ? name + ' ' : ''}${n} รายการ`;
  if (paid && navigator.vibrate) navigator.vibrate(10);
  toast(paid ? `จ่าย ${label} แล้ว` : `ยกเลิกจ่าย ${label}`, {
    action: 'เลิกทำ', duration: UNDO_MS,
    onAction: () => store.update((st) => undoPay(st, done)),
  });
}

async function askCloseMonth() {
  const { items, history, groups } = store.state;
  const p = previewClose(items);
  const unpaid = items.filter((i) => !i.paid && !isZero(i));
  const unpaidCounted = countedItems(unpaid, groups);
  const notCounted = unpaid.length - unpaidCounted.length;
  const label = monthLabel(roundMonth(history));
  const lines = [
    `จ่ายแล้ว ${p.reset} รายการ`,
    unpaidCounted.length ? `ยกไปเดือนหน้า ${unpaidCounted.length} รายการ (${baht(sum(unpaidCounted), { decimals: 0 })})` : 'จ่ายครบทุกรายการ',
    notCounted ? `${EXCLUDED_LABEL} ยกไป ${notCounted} รายการ` : '',
    p.finishing.length ? `ผ่อนจบรอบนี้: ${p.finishing.join(', ')}` : '',
  ].filter(Boolean);
  const ok = await ask({
    title: `ปิดรอบ${label}`,
    body: lines.join('\n'),
    actions: [{ id: 'no', label: 'ยังก่อน' }, { id: 'yes', label: 'ปิดรอบเดือน', style: 'primary' }],
  });
  if (ok !== 'yes') return;
  const prev = { items: JSON.parse(JSON.stringify(items)), history: JSON.parse(JSON.stringify(history)), finance: JSON.parse(JSON.stringify(store.state.finance)) };
  let finished = [];
  store.update((st) => {
    const r = closeMonth(st.items, st.history, label, st.groups);
    st.items = r.items; st.history = r.history; finished = r.finished;
    st.finance = clearStatementAmounts(st.finance);
  });
  toast(finished.length ? `ปิดรอบแล้ว ผ่อนจบ: ${finished.join(', ')}` : 'ปิดรอบเดือนแล้ว', {
    action: 'เลิกทำ', duration: UNDO_MS,
    onAction: () => store.update((st) => { st.items = prev.items; st.history = prev.history; st.finance = prev.finance; }),
  });
}

enableSwipe(document.getElementById('app'), {
  onPay: (ids, name) => pay(ids, true, name),
  onDelete: (id) => {
    const item = store.state.items.find((i) => i.id === id);
    if (!item) return;
    let removed = null;
    store.update((st) => { removed = removeItem(st, id); });
    toast(`ลบ "${item.name}" แล้ว`, { action: 'เลิกทำ', duration: UNDO_MS, onAction: () => store.update((st) => restoreItem(st, removed)) });
  },
});

enableTurn(document.getElementById('app'), render);
onWideChange(render);

document.addEventListener('click', async (e) => {
  if (forwardHaptic(e)) return;
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'pay') pay(el.dataset.ids.split(','), true, el.dataset.name);
  if (a === 'unpay') pay(el.dataset.ids.split(','), false, el.dataset.name);
  if (a === 'pay-all') openPayAll(formCtx, el.dataset.group, (ids, name) => pay(ids, true, name));
  if (a === 'close-month') askCloseMonth();
  if (a === 'home-view') { home.setView(el.dataset.view); localStorage.setItem(KEYS.homeView, el.dataset.view); render(); }
  if (a === 'cal-month') turnMonth(Number(el.dataset.step), render);
  if (a === 'cal-day') { pickDay(el.dataset.day); render(); }
  if (a === 'add') openItemForm(formCtx, { group: el.dataset.group });
  if (a === 'edit') { const item = store.state.items.find((i) => i.id === el.dataset.id); if (item) openItemForm(formCtx, { item }); }
  if (a === 'bundle') openBundle(formCtx, el.dataset.name, el.dataset.ids.split(','));
  if (a === 'edit-group') openGroupForm(formCtx, el.dataset.group, (newName) => { if (location.hash.startsWith('#/group/')) location.hash = '#/group/' + encodeURIComponent(newName); });
  if (a === 'summary-image') openSummaryImage(formCtx, el.dataset.group);
  if (a === 'sync-setup') openSyncForm(formCtx);
  if (a === 'sync-share') openShareSync(formCtx);
  if (a === 'backup-file') saveBackupFile(formCtx);
  if (a === 'backup-copy') copyBackup(formCtx);
  if (a === 'restore') openRestoreForm(formCtx);
  if (a === 'edit-finance') openFinanceForm(formCtx);
  if (a === 'edit-payoff') openPayoffForm(formCtx);
  if (a === 'edit-debt') openDebtForm(formCtx, el.dataset.id);
  if (a === 'open-month') openMonth(formCtx, Number(el.dataset.index));
  if (a === 'toggle-amounts') {
    setMasked(!isMasked());
    localStorage.setItem(KEYS.hideAmounts, isMasked() ? '1' : '0');
    render();
    const btn = document.querySelector('[data-action=toggle-amounts]');
    if (btn) btn.focus({ preventScroll: true });
  }
  if (a === 'dismiss-banner') { localStorage.setItem(KEYS.bannerDismissed, el.dataset.text); render(); }
  if (a === 'theme') { localStorage.setItem(KEYS.theme, el.dataset.theme); applyTheme(el.dataset.theme); render(); }
  if (a === 'push-on') {
    try { await push.enable(); toast('เปิดแจ้งเตือนแล้ว กำลังส่งข้อความทดสอบ รอประมาณ 1 นาที'); } catch (err) { toast(err.message, { duration: 6000 }); }
  }
  if (a === 'push-test') {
    try { await push.test(); toast('ขอข้อความทดสอบแล้ว รอประมาณ 1 นาที'); } catch (err) { toast(err.message, { duration: 6000 }); }
  }
  if (a === 'push-off') {
    const ok = await ask({
      title: 'ปิดแจ้งเตือนในเครื่องนี้?',
      body: 'เปิดใหม่ได้ทุกเมื่อ',
      actions: [{ id: 'no', label: 'ยังก่อน' }, { id: 'yes', label: 'ปิดแจ้งเตือน', style: 'primary' }],
    });
    if (ok !== 'yes') return;
    try { await push.disable(); toast('ปิดแจ้งเตือนแล้ว'); } catch (err) { toast(err.message, { duration: 6000 }); }
  }
  if (a === 'sync-now') { await sync.run(); if (sync.status.state === 'ok') toast('ซิงก์เรียบร้อย'); }
  if (a === 'force-pull') {
    const ok = await ask({
      title: 'ดึงจาก GitHub มาทับ?',
      body: 'ข้อมูลในเครื่องนี้จะถูกแทนที่ โดยสำรองของเดิมไว้',
      actions: [{ id: 'no', label: 'ยังก่อน' }, { id: 'yes', label: 'ดึงมาทับ', style: 'primary' }],
    });
    if (ok !== 'yes') return;
    store.saveConflictBackup(store.snapshot());
    await sync.run({ forcePull: true });
    if (sync.status.state === 'ok') toast('ดึงข้อมูลล่าสุดจาก GitHub แล้ว');
  }
});

// เปลี่ยนหน้าแบบแอป: เข้าหน้ากลุ่มเลื่อนจากขวา กลับเลื่อนไปขวา สลับแท็บค่อยๆ เปลี่ยน
function navKind(from, to) {
  const isGroup = (k) => k && k.startsWith('/group/');
  if (!isGroup(from) && isGroup(to)) return 'push';
  if (isGroup(from) && !isGroup(to)) return 'pop';
  return 'tab';
}
window.addEventListener('hashchange', () => {
  const next = route().key;
  if (next === lastKey) { render(); return; }
  const kind = navKind(lastKey, next);
  if (!document.startViewTransition || reducedMotion() || document.querySelector('.sheet')) { render(); return; }
  document.documentElement.dataset.nav = kind;
  const t = document.startViewTransition(() => render());
  t.finished.finally(() => { delete document.documentElement.dataset.nav; });
});
window.addEventListener('online', () => sync.run());
window.addEventListener('offline', () => sync.run());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { sync.run(); push.refresh(); } });
const setupFromLink = takeSetupFromUrl();
render();
if (setupFromLink !== null) applySetupFromLink(formCtx, setupFromLink);
else sync.run();
hideSplash();

// หน้าโหลด: รอฟอนต์ (ไม่เกิน 1.5 วิ) และโชว์อย่างน้อยครึ่งวินาทีนับจากเปิดหน้า จะได้ไม่กะพริบ
function hideSplash() {
  const el = document.getElementById('splash');
  if (!el) return;
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
  const wait = new Promise((r) => setTimeout(r, Math.max(0, 500 - performance.now())));
  const cap = new Promise((r) => setTimeout(r, 1500));
  Promise.all([Promise.race([fonts, cap]), wait]).then(() => {
    if (reducedMotion()) { el.remove(); return; }
    el.classList.add('out');
    setTimeout(() => el.remove(), 320);
  });
}

// ติดตั้งเป็นแอปบนหน้าจอโฮม และเปิดได้ตอนไม่มีเน็ต (เฉพาะตอนเปิดจากลิงก์หลัก)
if ('serviceWorker' in navigator && !location.pathname.includes('/v2/')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* ไม่เป็นไร แอปยังใช้ได้ปกติ */ });
  // แตะแจ้งเตือนตอนแอปเปิดค้างอยู่: ไปหน้าที่แจ้งเตือนชี้ (เช่นหน้ากลุ่ม)
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'open' && typeof e.data.hash === 'string') location.hash = e.data.hash || '#/';
  });
  push.refresh();
}
