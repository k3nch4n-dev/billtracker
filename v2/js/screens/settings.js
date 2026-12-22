import { html } from '../ui/dom.js';
import { KEYS } from '../store.js';

const VERSION = '2.8.0';

/** ข้อความเตือนเรื่องซิงก์ ว่างเปล่าถ้าไม่มีอะไรต้องบอก */
export function syncWarning(store, sync) {
  const x = store.getSyncConfig();
  const s = sync.status;
  if (!x) return 'ยังไม่ได้ตั้งค่าซิงก์ GitHub ข้อมูลอยู่ในเครื่องนี้เครื่องเดียว และ LINE จะไม่ได้ยอดล่าสุด';
  if (s.state === 'error') return 'ซิงก์ไม่สำเร็จ: ' + s.message + ' ข้อมูลยังอยู่ในเครื่องนี้ครบ';
  if (s.state === 'conflict') return s.message;
  if (x.expires) {
    const d = Math.ceil((new Date(x.expires + 'T23:59:59') - Date.now()) / 864e5);
    if (d < 0) return 'token GitHub หมดอายุแล้ว ซิงก์ไม่ได้จนกว่าจะเปลี่ยน token';
    if (d <= 7) return 'token GitHub จะหมดอายุใน ' + d + ' วัน';
  }
  return '';
}

/** แถบเตือนบนหน้าหลัก ปิดได้ และจะขึ้นใหม่เมื่อข้อความเปลี่ยน */
export function syncBanner(store, sync) {
  const w = syncWarning(store, sync);
  if (!w || store.storage.getItem(KEYS.bannerDismissed) === w) return '';
  const tone = ['error', 'conflict'].includes(sync.status.state) ? 'error' : 'warn';
  return html`<div class="notice ${tone}" data-key="banner" role="status"><a href="#/settings">${w}</a>
    <button type="button" data-action="dismiss-banner" data-text="${w}" aria-label="ปิดแถบเตือน">×</button></div>`;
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
    case 'ok': return { title: 'ซิงก์แล้ว', time: t, sub: `ล่าสุด ${t} LINE จะได้ยอดนี้` };
    case 'syncing': return { title: 'กำลังซิงก์...', sub: '' };
    case 'error': return { title: 'ซิงก์ไม่สำเร็จ', sub: s.message };
    case 'conflict': return { title: 'ข้อมูลไม่ตรงกัน', sub: 'กด "ซิงก์ตอนนี้" เพื่อเลือกว่าจะใช้ของฝั่งไหน' };
    case 'offline': return { title: 'ออฟไลน์', sub: 'แก้ไขได้ตามปกติ จะซิงก์ให้เองเมื่อกลับมาออนไลน์' };
    case 'off': return { title: 'ยังไม่ได้ตั้งค่าซิงก์', sub: 'ข้อมูลอยู่ในเครื่องนี้เครื่องเดียว และ LINE จะไม่ได้ยอดล่าสุด' };
    default: return { title: 'ยังไม่ได้ซิงก์รอบนี้', sub: '' };
  }
}

/** การ์ดแจ้งเตือน: บอกตรงๆ ว่าเครื่องนี้อยู่สถานะไหน และต้องทำอะไรต่อ */
function pushPanel(store, push) {
  const p = push.state;
  const x = store.getSyncConfig();
  const hasDue = Object.values(store.state.groups || {}).some((g) => g && g.due) || store.state.items.some((i) => i.due && !i.paid);
  const what = 'เตือนก่อนบิลครบกำหนด 3 วันและวันครบกำหนด ตอน 8 โมงเช้า และสรุปยอดวันสุดท้ายของเดือน';
  let state, sub = '', actions = '';
  if (p.support === 'home-screen') {
    state = 'off'; sub = 'เปิดแจ้งเตือนได้เมื่อเปิดแอปจากไอคอน BillTracker บนหน้าจอโฮม (iOS 16.4 ขึ้นไป) ถ้ายังไม่มีไอคอน: เปิดลิงก์นี้ใน Safari กดปุ่มแชร์ แล้วเลือก "เพิ่มไปยังหน้าจอโฮม"';
    return html`<section class="panel" data-key="pushpanel"><div class="syncstate"><span class="dot off"></span><div><b>ยังเปิดแจ้งเตือนในหน้านี้ไม่ได้</b><div class="sum-lbl">${sub}</div></div></div></section>`;
  }
  if (p.support !== 'ok') {
    return html`<section class="panel" data-key="pushpanel"><div class="syncstate"><span class="dot off"></span><div><b>เบราว์เซอร์นี้ยังไม่รองรับแจ้งเตือน</b><div class="sum-lbl">ใช้ iPhone เปิดจากไอคอนบนหน้าจอโฮมแทน</div></div></div></section>`;
  }
  if (!x) {
    state = 'off'; sub = 'ต้องตั้งค่าซิงก์ GitHub ก่อน แจ้งเตือนส่งมาจาก repo เดียวกัน';
  } else if (p.permission === 'denied') {
    state = 'error'; sub = 'iPhone ปิดแจ้งเตือนของแอปนี้ไว้ เปิดได้ที่ การตั้งค่า > การแจ้งเตือน > BillTracker แล้วกลับมาที่หน้านี้';
  } else if (p.subscribed) {
    state = 'ok'; sub = what;
    actions = html`<div class="btnrow"><button type="button" class="btn quiet" data-action="push-test" aria-busy="${p.busy}" ${p.busy ? 'disabled' : ''}>ส่งทดสอบ</button>
      <button type="button" class="btn quiet" data-action="push-off" ${p.busy ? 'disabled' : ''}>ปิดแจ้งเตือน</button></div>`;
  } else {
    state = 'off'; sub = what;
    actions = html`<div class="btnrow"><button type="button" class="btn primary" data-action="push-on" aria-busy="${p.busy}" ${p.busy ? 'disabled' : ''}>${p.busy ? 'กำลังเปิด...' : 'เปิดแจ้งเตือน'}</button></div>`;
  }
  const title = state === 'ok' ? 'เปิดแจ้งเตือนแล้วในเครื่องนี้' : state === 'error' ? 'แจ้งเตือนถูกปิดอยู่' : 'ยังไม่ได้เปิดแจ้งเตือน';
  return html`<section class="panel" data-key="pushpanel">
    <div class="syncstate"><span class="dot ${state}"></span><div><b>${title}</b><div class="sum-lbl">${sub}</div></div></div>
    ${x && !hasDue ? html`<div class="sum-lbl" style="margin-top:8px">ยังไม่มีกลุ่มไหนตั้งวันครบกำหนด ตั้งได้ที่หน้ากลุ่ม > ตั้งค่ากลุ่ม ไม่งั้นจะได้แค่สรุปสิ้นเดือน</div>` : ''}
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
    ${w ? html`<div class="notice ${['error', 'conflict'].includes(sync.status.state) ? 'error' : 'warn'}"><a>${w}</a></div>` : ''}
    <section class="panel" data-key="syncpanel">
      <div class="syncstate"><span class="dot ${x ? sync.status.state : 'off'}"></span>
        <div><b>${!x ? 'ยังไม่ได้ตั้งค่าซิงก์' : st.title === 'ซิงก์แล้ว' ? 'ซิงก์กับ GitHub แล้ว' : st.title}</b>${(x ? st.sub : statusLine({ status: { state: 'off' } }).sub) ? html`<div class="sum-lbl">${x ? st.sub : statusLine({ status: { state: 'off' } }).sub}</div>` : ''}</div></div>
      ${x ? html`<div class="sum-lbl" style="margin-top:8px">repo ${x.owner}/${x.repo}${x.expires ? ` · token ใช้ได้ถึง ${new Date(x.expires + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div>
      <div class="btnrow"><button type="button" class="btn quiet" data-action="sync-now" aria-busy="${sync.status.state === 'syncing'}">${sync.status.state === 'syncing' ? 'กำลังซิงก์...' : 'ซิงก์ตอนนี้'}</button>
        <button type="button" class="btn quiet" data-action="sync-setup">แก้การตั้งค่า</button></div>
      <button type="button" class="linkbtn" style="margin-top:10px" data-action="sync-share">ส่งการตั้งค่าซิงก์ไปเครื่องอื่น</button>
      <button type="button" class="linkbtn" style="margin-top:10px" data-action="force-pull">ดึงข้อมูลจาก GitHub มาทับเครื่องนี้</button>`
      : html`<div class="btnrow"><button type="button" class="btn primary" data-action="sync-setup">ตั้งค่าซิงก์</button></div>`}
    </section>
    <div class="sec">แจ้งเตือน</div>
    ${push ? pushPanel(store, push) : ''}
    <div class="sec">การแสดงผล</div>
    <div class="seg" role="group" aria-label="ธีม">
      ${[['light', 'สว่าง'], ['dark', 'มืด'], ['auto', 'ตามเครื่อง']].map(([v, l]) => html`<button type="button" data-action="theme" data-theme="${v}" aria-pressed="${theme === v}">${l}</button>`)}
    </div>
    <div class="sec">ข้อมูล</div>
    <div class="list">
      <button type="button" class="row" data-action="backup-file"><div class="row-mid"><div class="row-name">บันทึกไฟล์สำรอง</div><div class="row-sub">ได้ไฟล์ .json เก็บไว้ใน Files หรือส่งเข้าแชต LINE ของตัวเอง</div></div></button>
      <button type="button" class="row" data-action="backup-copy"><div class="row-mid"><div class="row-name">คัดลอกข้อมูลสำรอง</div><div class="row-sub">ใช้เมื่อบันทึกไฟล์ไม่ได้ เช่นในเบราว์เซอร์ของ LINE</div></div></button>
      <button type="button" class="row" data-action="restore"><div class="row-mid"><div class="row-name">กู้คืนข้อมูล</div><div class="row-sub">จากไฟล์หรือข้อความสำรอง ใช้กับไฟล์จากแอปเดิมได้</div></div></button>
      <a class="row" href="v1/"><div class="row-mid"><div class="row-name">เปิดแอปเดิม</div><div class="row-sub">อยู่ที่ /v1/ ใช้ข้อมูลชุดเดียวกัน</div></div><span class="chev">›</span></a>
    </div>
    <p class="sum-lbl" style="margin:12px 4px">เวอร์ชัน ${VERSION} · ก่อนเปิดครั้งแรกได้สำรองข้อมูลเดิมไว้ในเครื่องแล้ว</p>
  </main>`;
}
