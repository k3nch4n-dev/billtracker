import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { KEYS } from '../store.js';

const VERSION = '3.1.2';

/** ข้อความเตือนเรื่องซิงก์ ว่างเปล่าถ้าไม่มีอะไรต้องบอก */
export function syncWarning(store, sync) {
  const x = store.getSyncConfig();
  const s = sync.status;
  if (!x) return 'ยังไม่ได้ตั้งค่าซิงก์';
  if (s.state === 'error') return 'ซิงก์ไม่สำเร็จ แตะเพื่อดู';
  if (s.state === 'conflict') return 'ข้อมูลไม่ตรงกัน แตะเพื่อเลือก';
  if (x.expires) {
    const d = Math.ceil((new Date(x.expires + 'T23:59:59') - Date.now()) / 864e5);
    if (d < 0) return 'token หมดอายุแล้ว ต้องเปลี่ยนใหม่';
    if (d <= 7) return 'token หมดอายุใน ' + d + ' วัน';
  }
  return '';
}

/** แถบเตือนบนหน้าหลัก ปิดได้ และจะขึ้นใหม่เมื่อข้อความเปลี่ยน */
export function syncBanner(store, sync) {
  const w = syncWarning(store, sync);
  // จำสาเหตุไว้ด้วย ปิดแถบของปัญหาหนึ่งแล้วปัญหาใหม่ยังต้องขึ้น
  const id = w + '|' + (sync.status.message || '');
  if (!w || store.storage.getItem(KEYS.bannerDismissed) === id) return '';
  const tone = ['error', 'conflict'].includes(sync.status.state) ? 'error' : 'warn';
  return html`<div class="notice ${tone}" data-key="banner" role="status"><a href="#/settings">${w}</a>
    <button type="button" data-action="dismiss-banner" data-text="${id}" aria-label="ปิดแถบเตือน">×</button></div>`;
}

/** บรรทัดสถานะซิงก์เล็กๆ ใต้ยอดรวม: เห็นตลอดว่าข้อมูลขึ้น GitHub แล้วหรือยัง */
export function syncLine(store, sync) {
  if (!store.getSyncConfig()) return '';
  const st = statusLine(sync);
  return html`<div class="syncline" data-key="syncline" aria-live="polite"><span class="dot ${sync.status.state}"></span><span>${st.title}${sync.status.state === 'ok' ? ' ' + st.time : ''}</span></div>`;
}

function statusLine(sync) {
  const s = sync.status;
  const t = s.at ? s.at.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
  switch (s.state) {
    case 'ok': return { title: 'ซิงก์แล้ว', time: t, sub: `ล่าสุด ${t}` };
    case 'syncing': return { title: 'กำลังซิงก์...', sub: '' };
    case 'error': return { title: 'ซิงก์ไม่สำเร็จ', sub: s.message };
    case 'conflict': return { title: 'ข้อมูลไม่ตรงกัน', sub: 'กด "ซิงก์ตอนนี้" เพื่อเลือก' };
    case 'offline': return { title: 'ออฟไลน์', sub: 'จะซิงก์เองเมื่อออนไลน์' };
    case 'off': return { title: 'ยังไม่ได้ตั้งค่าซิงก์', sub: 'ข้อมูลอยู่ในเครื่องนี้เท่านั้น' };
    default: return { title: 'ยังไม่ได้ซิงก์รอบนี้', sub: '' };
  }
}

/** การ์ดแจ้งเตือน: บอกตรงๆ ว่าเครื่องนี้อยู่สถานะไหน และต้องทำอะไรต่อ */
function pushPanel(store, push) {
  const p = push.state;
  const x = store.getSyncConfig();
  const hasDue = Object.values(store.state.groups || {}).some((g) => g && g.due) || store.state.items.some((i) => i.due && !i.paid);
  const what = 'เตือนล่วงหน้า 3 วัน และในวันครบกำหนด';
  let state, sub = '', actions = '';
  if (p.support === 'home-screen') {
    state = 'off'; sub = 'เปิดจากไอคอนบนหน้าจอโฮม ถ้ายังไม่มี: Safari > แชร์ > เพิ่มไปยังหน้าจอโฮม';
    return html`<section class="card pad" data-key="pushpanel"><div class="syncstate"><span class="dot off"></span><div><b>เปิดแจ้งเตือนที่นี่ไม่ได้</b><div class="soft">${sub}</div></div></div></section>`;
  }
  if (p.support !== 'ok') {
    return html`<section class="card pad" data-key="pushpanel"><div class="syncstate"><span class="dot off"></span><div><b>เบราว์เซอร์นี้ไม่รองรับ</b><div class="soft">เปิดจากไอคอนบนหน้าจอโฮมแทน</div></div></div></section>`;
  }
  if (!x) {
    state = 'off'; sub = 'ตั้งค่าซิงก์ก่อน';
  } else if (p.permission === 'denied') {
    state = 'error'; sub = 'เปิดที่ การตั้งค่า iPhone > การแจ้งเตือน';
  } else if (p.subscribed) {
    state = 'ok'; sub = what;
    actions = html`<div class="btnrow"><button type="button" class="btn quiet" data-action="push-test" aria-busy="${p.busy}" ${p.busy ? 'disabled' : ''}>ส่งทดสอบ</button>
      <button type="button" class="btn quiet" data-action="push-off" ${p.busy ? 'disabled' : ''}>ปิดแจ้งเตือน</button></div>`;
  } else {
    state = 'off'; sub = what;
    actions = html`<div class="btnrow"><button type="button" class="btn primary" data-action="push-on" aria-busy="${p.busy}" ${p.busy ? 'disabled' : ''}>${p.busy ? 'กำลังเปิด...' : 'เปิดแจ้งเตือน'}</button></div>`;
  }
  const title = state === 'ok' ? 'เปิดแจ้งเตือนแล้ว' : state === 'error' ? 'แจ้งเตือนถูกปิดอยู่' : 'ยังไม่ได้เปิดแจ้งเตือน';
  return html`<section class="card pad" data-key="pushpanel">
    <div class="syncstate"><span class="dot ${state}"></span><div><b>${title}</b><div class="soft">${sub}</div></div></div>
    ${x && !hasDue ? html`<div class="soft" style="margin-top:8px">ยังไม่มีบิลที่ตั้งวันครบกำหนด</div>` : ''}
    ${actions}
  </section>`;
}

export function render({ store, sync, push }) {
  const x = store.getSyncConfig();
  const st = statusLine(sync);
  const w = syncWarning(store, sync);
  const theme = store.storage.getItem(KEYS.theme) || 'auto';
  return html`<main class="screen" data-key="settings">
    <h1 class="title">ตั้งค่า</h1>
    ${x && !['error', 'conflict'].includes(sync.status.state) && w ? html`<div class="notice warn"><a>${w}</a></div>` : ''}
    <section class="card pad" data-key="syncpanel">
      <div class="syncstate"><span class="dot ${x ? sync.status.state : 'off'}"></span>
        <div><b>${!x ? 'ยังไม่ได้ตั้งค่าซิงก์' : st.title === 'ซิงก์แล้ว' ? 'ซิงก์กับ GitHub แล้ว' : st.title}</b>${(x ? st.sub : statusLine({ status: { state: 'off' } }).sub) ? html`<div class="soft">${x ? st.sub : statusLine({ status: { state: 'off' } }).sub}</div>` : ''}</div></div>
      ${x ? html`<div class="soft" style="margin-top:8px">${x.owner}/${x.repo}${x.expires ? ` · token ถึง ${new Date(x.expires + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div>
      <div class="btnrow"><button type="button" class="btn quiet" data-action="sync-now" aria-busy="${sync.status.state === 'syncing'}">${sync.status.state === 'syncing' ? 'กำลังซิงก์...' : 'ซิงก์ตอนนี้'}</button>
        <button type="button" class="btn quiet" data-action="sync-setup">แก้การตั้งค่า</button></div>
      <div class="links"><button type="button" class="linkbtn" data-action="sync-share">ใช้กับเครื่องอื่น</button>
      <button type="button" class="linkbtn" data-action="force-pull">ดึงจาก GitHub มาทับ</button></div>`
      : html`<div class="btnrow"><button type="button" class="btn primary" data-action="sync-setup">ตั้งค่าซิงก์</button></div>`}
    </section>
    ${push ? pushPanel(store, push) : ''}
    <section class="card pad"><h2 class="card-head">การแสดงผล</h2>
    <div class="seg" role="group" aria-label="ธีม">
      ${[['light', 'สว่าง'], ['dark', 'มืด'], ['auto', 'ตามเครื่อง']].map(([v, l]) => html`<button type="button" data-action="theme" data-theme="${v}" aria-pressed="${theme === v}">${l}</button>`)}
    </div></section>
    <section class="card"><h2 class="card-head">ข้อมูล</h2>
      <button type="button" class="row" data-action="backup-file"><span class="row-mid"><span class="row-name">บันทึกไฟล์สำรอง</span><span class="row-sub">ไฟล์ .json</span></span></button>
      <button type="button" class="row" data-action="backup-copy"><span class="row-mid"><span class="row-name">คัดลอกข้อมูลสำรอง</span><span class="row-sub">ใช้เมื่อเปิดใน LINE</span></span></button>
      <button type="button" class="row" data-action="restore"><span class="row-mid"><span class="row-name">กู้คืนข้อมูล</span><span class="row-sub">จากไฟล์หรือข้อความ</span></span></button>
      <a class="row" href="v1/"><span class="row-mid"><span class="row-name">เปิดแอปเดิม</span><span class="row-sub">ใช้ข้อมูลชุดเดียวกัน</span></span>${raw(ICONS.next)}</a>
    </section>
    <p class="soft" style="margin:16px 4px 0;text-align:center">เวอร์ชัน ${VERSION}</p>
  </main>`;
}
