import { html } from '../ui/dom.js';
import { KEYS } from '../store.js';

const VERSION = '2.0.0-preview.1';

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
  return html`<div class="notice warn" role="status"><p><a href="#/settings" style="color:inherit">${w}</a></p>
    <button type="button" data-action="dismiss-banner" data-text="${w}" aria-label="ปิดแถบเตือน">×</button></div>`;
}

function statusLine(sync) {
  const s = sync.status;
  const t = s.at ? s.at.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
  switch (s.state) {
    case 'ok': return { title: 'ซิงก์กับ GitHub แล้ว', sub: `ล่าสุด ${t} · LINE จะได้ยอดนี้` };
    case 'syncing': return { title: 'กำลังซิงก์...', sub: '' };
    case 'error': return { title: 'ซิงก์ไม่สำเร็จ', sub: s.message };
    case 'conflict': return { title: 'ข้อมูลไม่ตรงกัน', sub: 'กด "ซิงก์ตอนนี้" เพื่อเลือกว่าจะใช้ของฝั่งไหน' };
    case 'off': return { title: 'ยังไม่ได้ตั้งค่าซิงก์', sub: 'ตั้งค่าได้ที่แอปเดิม ช่วงถัดไปจะย้ายมาไว้ที่นี่' };
    default: return { title: 'ยังไม่ได้ซิงก์รอบนี้', sub: '' };
  }
}

export function render({ store, sync }) {
  const x = store.getSyncConfig();
  const st = statusLine(sync);
  const w = syncWarning(store, sync);
  const theme = store.storage.getItem(KEYS.theme) || 'auto';
  return html`<main class="screen">
    <h1 class="title">ตั้งค่า</h1>
    ${w ? html`<div class="notice warn"><p>${w}</p></div>` : ''}
    <section class="panel">
      <div style="display:flex;gap:12px;align-items:center"><span class="dot ${sync.status.state}"></span>
        <div style="flex:1"><b>${st.title}</b>${st.sub ? html`<div class="sum-lbl">${st.sub}</div>` : ''}</div></div>
      ${x ? html`<div class="sum-lbl" style="margin-top:8px">repo ${x.owner}/${x.repo}</div>
      <div class="btnrow"><button type="button" class="btn quiet" data-action="sync-now">ซิงก์ตอนนี้</button>
        <button type="button" class="btn quiet" data-action="force-pull">ดึงจาก GitHub มาทับ</button></div>` : ''}
    </section>
    <div class="sec">การแสดงผล</div>
    <div class="seg" role="group" aria-label="ธีม">
      ${[['light', 'สว่าง'], ['dark', 'มืด'], ['auto', 'ตามเครื่อง']].map(([v, l]) => html`<button type="button" data-action="theme" data-theme="${v}" aria-pressed="${theme === v}">${l}</button>`)}
    </div>
    <div class="sec">ข้อมูล</div>
    <div class="list">
      <a class="row" href="../"><div class="row-mid"><div class="row-name">เปิดแอปเดิม</div><div class="row-sub">เพิ่ม แก้ไข สำรองข้อมูล ยังทำที่แอปเดิม</div></div><span class="chev">›</span></a>
    </div>
    <p class="sum-lbl" style="margin:12px 4px">เวอร์ชัน ${VERSION} · ก่อนเปิดครั้งแรกได้สำรองข้อมูลเดิมไว้ในเครื่องแล้ว</p>
  </main>`;
}
