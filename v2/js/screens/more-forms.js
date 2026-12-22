// sheet ของหน้าตั้งค่า การเงิน และประวัติ
import { html } from '../ui/dom.js';
import { openSheet, ask } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { baht, sum } from '../logic/money.js';
import { EXCLUDED_LABEL } from '../logic/totals.js';
import { makeBackup, parseBackup, describeBackup, backupFileName } from '../logic/backup.js';
import { field, readForm, showErrors } from './forms.js';
import { encodeSetup, decodeSetup, setupLink } from '../logic/setupcode.js';

/* ---------- ตั้งค่าซิงก์ ---------- */
const CODE_HINT = 'ได้จากปุ่ม "ส่งการตั้งค่าซิงก์ไปเครื่องอื่น" ในเครื่องที่ซิงก์อยู่แล้ว วางแล้วจะซิงก์ทันที';
export function openSyncForm(ctx) {
  const { store, sync } = ctx;
  const cur = store.getSyncConfig() || JSON.parse(store.storage.getItem('gh_sync_cfg_v1') || 'null') || {};
  const { sheet, close } = openSheet(html`
    <form class="form" novalidate>
      <h2>ซิงก์กับ GitHub</h2>
      <p>ข้อมูลจะเก็บเป็นไฟล์ data.json ใน repo ส่วนตัว LINE จะอ่านยอดจากไฟล์นี้ token เก็บในเครื่องนี้เท่านั้น</p>
      ${field('code', 'มีรหัสจากเครื่องอื่น? วางตรงนี้', html`<input id="f-code" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="BT1-...">`, CODE_HINT)}
      ${field('owner', 'ชื่อผู้ใช้ GitHub', html`<input id="f-owner" name="owner" autocomplete="off" autocapitalize="off" value="${cur.owner || ''}" placeholder="เช่น k3nch4n-dev">`)}
      ${field('repo', 'ชื่อ repository', html`<input id="f-repo" name="repo" autocomplete="off" autocapitalize="off" value="${cur.repo || ''}" placeholder="เช่น billtracker-data">`)}
      ${field('token', 'Personal Access Token', html`<input id="f-token" name="token" type="password" autocomplete="off" placeholder="${cur.token ? 'ว่างไว้ = ใช้ token เดิม' : 'github_pat_...'}">`, cur.token ? 'มี token อยู่แล้ว ใส่ใหม่เฉพาะตอนต่ออายุ' : '')}
      ${field('expires', 'token หมดอายุวันที่ (ถ้ามี)', html`<input id="f-expires" name="expires" type="date" value="${cur.expires || ''}">`, 'จะเตือนล่วงหน้า 7 วัน')}
      <div class="btnrow"><button type="submit" class="btn primary">บันทึกและซิงก์</button></div>
    </form>`, { label: 'ซิงก์กับ GitHub' });
  const form = sheet.querySelector('form');
  let pasted = null;
  form.elements.code.addEventListener('input', (e) => {
    const v = e.target.value.trim();
    pasted = decodeSetup(v);
    if (!v) { showErrors(form, {}, { code: CODE_HINT }); return; }
    if (!pasted) { showErrors(form, { code: 'รหัสไม่ถูกต้อง ลองคัดลอกใหม่อีกครั้ง' }, { code: CODE_HINT }); return; }
    showErrors(form, {}, { code: CODE_HINT });
    form.elements.owner.value = pasted.owner;
    form.elements.repo.value = pasted.repo;
    form.elements.expires.value = pasted.expires;
    form.requestSubmit();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = readForm(form);
    const cfg = { owner: v.owner.trim(), repo: v.repo.trim(), token: v.token.trim() || (pasted && pasted.token) || cur.token || '', expires: v.expires || '' };
    const errors = {};
    if (!cfg.owner) errors.owner = 'ใส่ชื่อผู้ใช้ GitHub';
    if (!cfg.repo) errors.repo = 'ใส่ชื่อ repository';
    if (!cfg.token) errors.token = 'ใส่ token';
    if (Object.keys(errors).length) { showErrors(form, errors); return; }
    const btn = form.querySelector('[type=submit]');
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; btn.textContent = 'กำลังซิงก์...';
    store.setSyncConfig(cfg);
    await sync.run();
    btn.removeAttribute('aria-busy'); btn.disabled = false; btn.textContent = 'บันทึกและซิงก์';
    if (sync.status.state === 'ok') { close(); toast('ซิงก์เรียบร้อย'); }
    else showErrors(form, { [sync.status.message.includes('token') ? 'token' : 'repo']: sync.status.message });
  });
}

/* ---------- ส่งการตั้งค่าซิงก์ไปเครื่องอื่น ---------- */
export function openShareSync(ctx) {
  const cfg = ctx.store.getSyncConfig();
  if (!cfg) return;
  const code = encodeSetup(cfg);
  const link = setupLink(location.href, cfg);
  const { sheet } = openSheet(html`
    <div class="form">
      <h2>ส่งการตั้งค่าซิงก์ไปเครื่องอื่น</h2>
      <p>ใช้ตอนเพิ่มแอปบนหน้าจอโฮมใหม่ หรือเปิดในเครื่องอื่น ไม่ต้องพิมพ์ token เอง</p>
      <div class="notice warn"><a>รหัสนี้มี token อยู่ข้างใน ใครได้ไปก็แก้ข้อมูลบิลได้ ส่งให้ตัวเองเท่านั้น และอย่าโพสต์ในกลุ่ม</a></div>
      <p><b>แอปบนหน้าจอโฮม:</b> กด "คัดลอกรหัส" แล้วเปิดแอป ไปที่ ตั้งค่า &gt; ตั้งค่าซิงก์ แล้ววางรหัสในช่องบนสุด ถ้าใช้การแจ้งเตือน กด "เปิดแจ้งเตือน" ในแอปนั้นอีกครั้ง เพราะ iPhone ให้แต่ละการติดตั้งขออนุญาตเอง</p>
      <p><b>เครื่องอื่น:</b> กด "แชร์ลิงก์" ส่งเข้าแชต LINE ของตัวเอง แล้วเปิดลิงก์ในเครื่องนั้น</p>
      <div class="btnrow"><button type="button" class="btn primary" data-share="code">คัดลอกรหัส</button>
        <button type="button" class="btn quiet" data-share="link">แชร์ลิงก์</button></div>
    </div>`, { label: 'ส่งการตั้งค่าซิงก์ไปเครื่องอื่น' });
  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch { window.prompt('คัดลอกข้อความนี้', text); }
  };
  sheet.querySelector('[data-share="code"]').addEventListener('click', () => copy(code, 'คัดลอกรหัสแล้ว ไปวางในแอปที่หน้าจอโฮมได้เลย'));
  sheet.querySelector('[data-share="link"]').addEventListener('click', async () => {
    if (navigator.share) {
      try { await navigator.share({ title: 'ตั้งค่าซิงก์ BillTracker', url: link }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    copy(link, 'คัดลอกลิงก์แล้ว');
  });
}

/** เปิดจากลิงก์ #setup=... : ลบรหัสออกจากแถบที่อยู่ก่อน แล้วถามก่อนตั้งค่า */
export function takeSetupFromUrl() {
  if (!location.hash.startsWith('#setup=')) return null;
  const cfg = decodeSetup(location.hash);
  history.replaceState(null, '', location.pathname + location.search + '#/settings');
  return cfg || false;
}

export async function applySetupFromLink(ctx, cfg) {
  const { store, sync } = ctx;
  if (cfg === false) { toast('ลิงก์ตั้งค่าซิงก์ไม่ถูกต้อง ลองคัดลอกใหม่จากเครื่องเดิม'); return; }
  const cur = store.getSyncConfig();
  if (cur && cur.owner === cfg.owner && cur.repo === cfg.repo && cur.token === cfg.token) { toast('เครื่องนี้ตั้งค่าซิงก์ไว้แล้ว'); return; }
  const ok = await ask({
    title: 'ตั้งค่าซิงก์จากลิงก์นี้?',
    body: `จะซิงก์กับ repo ${cfg.owner}/${cfg.repo}` + (cur ? ' แทนการตั้งค่าเดิมในเครื่องนี้' : ''),
    actions: [{ id: 'no', label: 'ยังก่อน' }, { id: 'yes', label: 'ตั้งค่าและซิงก์', style: 'primary' }],
  });
  if (ok !== 'yes') return;
  store.setSyncConfig(cfg);
  await sync.run();
  if (sync.status.state === 'ok') toast('ซิงก์เรียบร้อย');
}

/* ---------- สำรองข้อมูล ---------- */
export async function saveBackupFile(ctx) {
  const text = JSON.stringify(makeBackup(ctx.store.state), null, 2);
  const name = backupFileName();
  const file = new File([text], name, { type: 'application/json' });
  // iPhone / LINE: แชร์ไฟล์ไป Files หรือส่งให้ตัวเองใน LINE ได้
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('บันทึกไฟล์ ' + name + ' แล้ว');
}

export async function copyBackup(ctx) {
  const text = JSON.stringify(makeBackup(ctx.store.state));
  try { await navigator.clipboard.writeText(text); toast('คัดลอกข้อมูลสำรองแล้ว วางเก็บไว้ในแชต LINE ของตัวเองได้'); }
  catch { toast('คัดลอกไม่ได้ในเบราว์เซอร์นี้ ลองใช้ "บันทึกไฟล์สำรอง" แทน'); }
}

export function openRestoreForm(ctx) {
  const { store } = ctx;
  const { sheet, close } = openSheet(html`
    <form class="form" novalidate>
      <h2>กู้คืนข้อมูล</h2>
      <p>เลือกไฟล์สำรอง หรือวางข้อความสำรอง ข้อมูลตอนนี้จะถูกเก็บสำรองไว้ในเครื่องก่อนกู้คืน</p>
      <div class="field" data-field="file"><label for="f-file">ไฟล์สำรอง (.json)</label><input id="f-file" name="file" type="file" accept="application/json,.json,.txt"></div>
      <div class="field" data-field="text"><label for="f-text">หรือวางข้อความสำรอง</label>
        <textarea id="f-text" name="text" rows="4" spellcheck="false"></textarea><p class="field-msg" id="m-text" aria-live="polite"></p></div>
      <div class="btnrow"><button type="submit" class="btn primary">ตรวจข้อมูล</button></div>
    </form>`, { label: 'กู้คืนข้อมูล' });
  const form = sheet.querySelector('form');
  form.elements.file.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) form.elements.text.value = await f.text();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { data, error } = parseBackup(form.elements.text.value);
    if (error) { showErrors(form, { text: error }); return; }
    close();
    const ok = await ask({
      title: 'กู้คืนข้อมูลนี้?',
      body: `พบ ${describeBackup(data)} จะแทนที่ข้อมูลตอนนี้ (${store.state.items.length} บิล) และซิงก์ขึ้น GitHub`,
      actions: [{ id: 'no', label: 'ยกเลิก' }, { id: 'yes', label: 'กู้คืน', style: 'primary' }],
    });
    if (ok !== 'yes') return;
    const before = JSON.parse(JSON.stringify(store.snapshot()));
    store.saveConflictBackup(before);
    store.update((st) => {
      st.items = data.items;
      if (data.history) st.history = data.history;
      if (data.groups) st.groups = data.groups;
      if (data.finance) st.finance = data.finance;
    });
    toast('กู้คืนข้อมูลแล้ว', {
      action: 'เลิกทำ', duration: 6000,
      onAction: () => store.update((st) => { st.items = before.items; st.history = before.history; st.groups = before.groups; st.finance = before.finance; }),
    });
  });
}

/* ---------- ตัวเลขการเงิน ---------- */
export function openFinanceForm(ctx) {
  const { store } = ctx;
  const f = store.state.finance;
  const { sheet, close } = openSheet(html`
    <form class="form" novalidate>
      <h2>ตัวเลขของฉัน</h2>
      ${field('cash', 'เงินที่มีตอนนี้ (บาท)', html`<input id="f-cash" name="cash" inputmode="decimal" value="${f.cash || ''}">`)}
      ${field('buffer', 'เงินสำรองที่อยากเหลือไว้ (บาท)', html`<input id="f-buffer" name="buffer" inputmode="decimal" value="${f.buffer || ''}">`)}
      ${field('income', 'รายได้ต่อเดือน (บาท)', html`<input id="f-income" name="income" inputmode="decimal" value="${f.income || ''}">`, 'ใช้คำนวณภาระบิลต่อรายได้')}
      <div class="btnrow"><button type="submit" class="btn primary">บันทึก</button></div>
    </form>`, { label: 'ตัวเลขของฉัน' });
  const form = sheet.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = readForm(form);
    const errors = {}, out = {};
    for (const k of ['cash', 'buffer', 'income']) {
      const s = String(v[k]).replace(/,/g, '').trim();
      if (s === '') { out[k] = 0; continue; }
      const n = Number(s);
      if (isNaN(n) || n < 0) errors[k] = 'ใส่เป็นตัวเลข'; else out[k] = n;
    }
    if (Object.keys(errors).length) { showErrors(form, errors); return; }
    store.update((st) => { Object.assign(st.finance, out); });
    close();
    toast('บันทึกตัวเลขการเงินแล้ว');
  });
}

/* ---------- รายละเอียดเดือนในประวัติ ---------- */
export function openMonth(ctx, index) {
  const h = ctx.store.state.history[index];
  if (!h) return;
  const items = h.items || [];
  const counted = items.filter((i) => !i.excluded);
  const unpaid = counted.filter((i) => !i.paid);
  const others = items.filter((i) => i.excluded);
  openSheet(html`
    <h2>${h.label}</h2>
    <p>รวม ${baht(h.total, { decimals: 0 })} · จ่ายแล้ว ${counted.length - unpaid.length} จาก ${counted.length} รายการ</p>
    ${unpaid.length ? html`<div class="sec">ยังไม่จ่าย (ยกไปเดือนถัดไป)</div>
      <div class="list">${unpaid.map((i) => html`<div class="kv"><span>${i.name}</span><b>${baht(i.amount, { decimals: 0 })}</b></div>`)}</div>` : ''}
    <div class="sec">จ่ายแล้ว</div>
    <div class="list">${counted.filter((i) => i.paid).map((i) => html`<div class="kv"><span>${i.name}</span><b>${baht(i.amount, { decimals: 0 })}</b></div>`)}</div>
    ${others.length ? html`<div class="sec">${EXCLUDED_LABEL}<span>${baht(sum(others), { decimals: 0 })}</span></div>
      <div class="list">${others.map((i) => html`<div class="kv"><span>${i.name}${i.paid ? '' : html`<small class="est">ยังไม่จ่าย</small>`}</span><b>${baht(i.amount, { decimals: 0 })}</b></div>`)}</div>` : ''}
  `, { label: h.label });
}
