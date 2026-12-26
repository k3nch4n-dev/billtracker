// เพิ่ม แก้ ลบ บิล และจัดการกลุ่ม (ฟังก์ชันล้วน ทำงานกับ state ที่ส่งเข้ามา)
import { groupName } from './dates.js';
import { parseLogo } from './logo.js';

const intOrNull = (v) => (v === '' || v == null || isNaN(parseInt(v, 10)) ? null : parseInt(v, 10));

/** แยกวันที่จากช่องเลือกวัน 'YYYY-MM-DD' เป็นวันของทุกเดือน กับเดือนของรอบนี้ */
export function splitDue(date) {
  const m = /^(\d{4}-\d{2})-(\d{2})$/.exec(date || '');
  return m ? { due: Number(m[2]), dueMonth: m[1] } : { due: null, dueMonth: undefined };
}

/** บิลที่ใช้วันของกลุ่ม: เดือนของรอบนี้ตามบิลอื่นในกลุ่มที่ยังไม่จ่าย */
export function groupDueMonth(items, group, exceptId) {
  const it = items.find((i) => groupName(i) === (group || 'ทั่วไป') && !i.due && !i.paid && i.dueMonth && i.id !== exceptId);
  return it && it.dueMonth;
}

/** แปลงค่าจากฟอร์มเป็นบิล คืน { data } หรือ { errors: { field: ข้อความ } } */
export function parseItemForm(f) {
  const errors = {};
  const name = String(f.name || '').trim();
  if (!name) errors.name = 'ใส่ชื่อบิลก่อน';
  const amount = f.amount === '' || f.amount == null ? 0 : Number(String(f.amount).replace(/,/g, ''));
  if (isNaN(amount) || amount < 0) errors.amount = 'ยอดเงินต้องเป็นตัวเลข';
  const current = intOrNull(f.current), total = intOrNull(f.total);
  if (total !== null && total < 1) errors.total = 'จำนวนงวดต้องมากกว่า 0';
  if (current !== null && total !== null && current > total) errors.current = 'งวดปัจจุบันเกินจำนวนงวด';
  let due = intOrNull(f.due);
  if (due !== null && (due < 1 || due > 31)) errors.due = 'ใส่วันที่ 1 ถึง 31';
  // แผนผ่อนจากตัวคำนวณ (ถ้าใช้)
  let plan;
  if (f.planPer) {
    plan = { principal: Number(f.planPrincipal) || 0, type: f.planType || 'zero', rate: f.planType && f.planType !== 'zero' ? Number(f.planRate) || 0 : 0, per: Number(f.planPer), last: Number(f.planLast) || Number(f.planPer) };
    if (total === null) errors.total = 'ใส่จำนวนงวดทั้งหมด';
  }
  if (Object.keys(errors).length) return { errors };
  return {
    data: {
      name,
      group: String(f.group || '').trim(),
      amount: Math.round(amount * 100) / 100,
      current, total, due,
      must: !!f.must,
      note: String(f.note || '').trim(),
      ...(f.excluded === undefined ? {} : { excluded: f.excluded ? true : undefined }),
      ...(plan ? { plan } : f.planClear ? { plan: undefined } : {}),
    },
  };
}

export function newId(now = Date.now(), items = []) {
  let id = 'i' + now;
  while (items.some((i) => i.id === id)) id = 'i' + ++now;
  return id;
}

export function addItem(state, data, now = Date.now()) {
  const item = { id: newId(now, state.items), paid: false, ...data };
  state.items.push(item);
  return item;
}

export function updateItem(state, id, data) {
  const it = state.items.find((i) => i.id === id);
  // แก้ยอดบิลที่หักจากเงินที่มีไปแล้ว: หักเพิ่มหรือคืนส่วนต่าง
  if (it && it.cashTaken !== undefined && data.amount !== undefined && data.amount !== it.cashTaken) {
    state.finance.cash = Math.round(((Number(state.finance.cash) || 0) + it.cashTaken - data.amount) * 100) / 100;
    it.cashTaken = data.amount;
  }
  if (it) Object.assign(it, data);
  return it;
}

/** ลบแล้วคืน { item, index } ไว้ใช้เลิกทำ */
export function removeItem(state, id) {
  const index = state.items.findIndex((i) => i.id === id);
  if (index < 0) return null;
  const [item] = state.items.splice(index, 1);
  return { item, index };
}

export function restoreItem(state, removed) {
  state.items.splice(Math.min(removed.index, state.items.length), 0, removed.item);
}

/** รายชื่อกลุ่มเรียงตามจำนวนบิล (ใช้ทำชิปเลือกกลุ่ม) */
export function groupNames(items) {
  const count = {};
  for (const i of items) if (i.group) count[i.group] = (count[i.group] || 0) + 1;
  return Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b, 'th'));
}

/**
 * บันทึกการตั้งค่ากลุ่ม: เปลี่ยนชื่อ (ย้ายบิล วันครบกำหนด และยอดบัตรตามไปด้วย), วันครบกำหนด, บัตรเครดิต, ยอดบัตร, ไม่นับในยอดรวม, โลโก้
 * คืน { errors } ถ้าข้อมูลไม่ถูก
 */
export function saveGroup(state, oldName, f) {
  const name = String(f.name || '').trim();
  const errors = {};
  if (!name) errors.name = 'ใส่ชื่อกลุ่มก่อน';
  else if (name !== oldName && state.items.some((i) => groupName(i) === name)) errors.name = 'มีกลุ่มชื่อนี้อยู่แล้ว';
  const due = intOrNull(f.due);
  if (due !== null && (due < 1 || due > 31)) errors.due = 'ใส่วันที่ 1 ถึง 31';
  const full = f.full === '' || f.full == null ? null : Number(f.full);
  const min = f.min === '' || f.min == null ? null : Number(f.min);
  if ((full !== null && isNaN(full)) || (min !== null && isNaN(min))) errors.full = 'ยอดต้องเป็นตัวเลข';
  if (Object.keys(errors).length) return { errors };

  if (name !== oldName) {
    for (const i of state.items) if (groupName(i) === oldName) i.group = name;
    if (state.groups[oldName]) { state.groups[name] = state.groups[oldName]; delete state.groups[oldName]; }
    const cards = state.finance.cards || {};
    if (cards[oldName]) { cards[name] = cards[oldName]; delete cards[oldName]; }
  }
  // เลือกวันใหม่จากปฏิทิน: บอกบิลที่ใช้วันของกลุ่มด้วยว่าเป็นของเดือนไหน
  if ('dueMonth' in f) {
    for (const i of state.items) {
      if (groupName(i) !== name || i.due || i.paid) continue;
      if (f.dueMonth) i.dueMonth = f.dueMonth; else delete i.dueMonth;
    }
  }
  const meta = { ...(state.groups[name] || {}) };
  if (due === null) delete meta.due; else meta.due = due;
  meta.isCard = !!f.isCard;
  if (f.excluded) meta.excluded = true; else delete meta.excluded;
  if (f.logo !== undefined) { if (parseLogo(f.logo)) meta.logo = f.logo; else delete meta.logo; }
  state.groups[name] = meta;
  state.finance.cards = state.finance.cards || {};
  if (meta.isCard) {
    // ว่างไว้ = ให้แอปประมาณเอง
    const { full: _f, min: _m, ...rest } = state.finance.cards[name] || {};
    state.finance.cards[name] = { ...rest, ...(full ? { full } : {}), ...(min ? { min } : {}) };
  }
  else if (!meta.isCard) delete state.finance.cards[name];
  return { name };
}
