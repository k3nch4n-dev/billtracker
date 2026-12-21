// จุดเริ่มของแอป: โหลดข้อมูล ตั้งซิงก์ และสลับหน้าตาม #/...
import { createStore, KEYS } from './store.js';
import { createSync } from './sync.js';
import { ask } from './ui/sheet.js';
import { toast } from './ui/toast.js';
import { html, raw } from './ui/dom.js';
import { ICONS } from './ui/icons.js';
import * as home from './screens/home.js';
import * as group from './screens/group.js';
import * as history from './screens/history.js';
import * as finance from './screens/finance.js';
import * as settings from './screens/settings.js';

try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* ไม่รองรับ */ }

const store = createStore(localStorage);
applyTheme(localStorage.getItem(KEYS.theme) || 'auto');

const sync = createSync(store, {
  onState: () => render(),
  askConflict: async () => ask({
    title: 'ข้อมูลในเครื่องกับบน GitHub ไม่ตรงกัน',
    body: 'มีการแก้ไขทั้งสองฝั่งตั้งแต่ซิงก์ครั้งล่าสุด เลือกว่าจะใช้ของฝั่งไหน อีกฝั่งจะถูกเก็บสำรองไว้ในเครื่องนี้',
    actions: [{ id: 'remote', label: 'ใช้ของ GitHub' }, { id: 'local', label: 'ใช้ของเครื่องนี้', style: 'primary' }],
  }),
});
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
function render() {
  const r = route();
  const ctx = { store, sync };
  const tabs = html`<nav class="tabbar" aria-label="เมนูหลัก">${TABS.map((t) => html`
    <a href="#${t.path}" ${r.tab === t.path ? html`aria-current="page"` : ''}>${raw(ICONS[t.icon])}<span>${t.label}</span></a>`)}</nav>`;
  document.getElementById('app').innerHTML = html`${r.view(ctx)}${tabs}`.toString();
  if (r.key !== lastKey) { window.scrollTo(0, 0); lastKey = r.key; }
}

function applyTheme(v) {
  if (v === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', v);
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'dismiss-banner') { localStorage.setItem(KEYS.bannerDismissed, el.dataset.text); render(); }
  if (a === 'theme') { localStorage.setItem(KEYS.theme, el.dataset.theme); applyTheme(el.dataset.theme); render(); }
  if (a === 'sync-now') { await sync.run(); if (sync.status.state === 'ok') toast('ซิงก์เรียบร้อย'); }
  if (a === 'force-pull') {
    const ok = await ask({
      title: 'ดึงข้อมูลจาก GitHub มาทับเครื่องนี้?',
      body: 'ข้อมูลในเครื่องนี้จะถูกแทนที่ด้วยของบน GitHub ของเดิมจะเก็บสำรองไว้ในเครื่อง',
      actions: [{ id: 'no', label: 'ยังก่อน' }, { id: 'yes', label: 'ดึงมาทับ', style: 'primary' }],
    });
    if (ok !== 'yes') return;
    store.saveConflictBackup(store.snapshot());
    await sync.run({ forcePull: true });
    if (sync.status.state === 'ok') toast('ดึงข้อมูลล่าสุดจาก GitHub แล้ว');
  }
});

window.addEventListener('hashchange', render);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync.run(); });
render();
sync.run();
