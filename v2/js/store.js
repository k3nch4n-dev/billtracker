// ข้อมูลทั้งหมดของแอป เก็บใน localStorage ด้วยคีย์เดิมของเวอร์ชัน 1 ทุกตัว
// หลัก: เพิ่มได้ ห้ามเปลี่ยนความหมายหรือลบคีย์เดิม
import { fillDueMonth } from './logic/dates.js';

export const KEYS = {
  items: 'passbook_items_v1',
  history: 'passbook_history_v1',
  updated: 'passbook_updated_v1',
  finance: 'passbook_finance_v1',
  sync: 'gh_sync_cfg_v1',
  lastGroup: 'passbook_lastgroup_v1',
  // ของใหม่ในเวอร์ชัน 2
  groups: 'passbook_groups_v1',
  synced: 'passbook_synced_v1',
  backup: 'passbook_backup_before_v2',
  conflict: 'passbook_conflict_backup_v1',
  bannerDismissed: 'passbook_banner_dismissed_v1',
  theme: 'passbook_theme_v1',
  hideAmounts: 'passbook_hide_amounts_v1',
  homeView: 'passbook_home_view_v1',
};

const V1_KEYS = ['items', 'history', 'updated', 'finance', 'sync', 'lastGroup'];

function readJSON(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** สำรองทุกคีย์ของเวอร์ชัน 1 ไว้ครั้งเดียว ก่อนเวอร์ชัน 2 เขียนอะไรลงไป */
export function backupOnce(storage, now = Date.now()) {
  if (storage.getItem(KEYS.backup) != null) return false;
  const snap = { at: now, keys: {} };
  for (const k of V1_KEYS) {
    const v = storage.getItem(KEYS[k]);
    if (v != null) snap.keys[KEYS[k]] = v;
  }
  storage.setItem(KEYS.backup, JSON.stringify(snap));
  return true;
}

/** การเงินเดิมเก็บยอดบัตรใน fin.cards; กลุ่มที่มียอดเต็ม/ขั้นต่ำถือว่าเป็นบัตรเครดิต */
export function deriveGroups(groups, finance) {
  const out = { ...groups };
  for (const [name, c] of Object.entries((finance && finance.cards) || {})) {
    if (!c) continue;
    const isCard = c.isCard ?? (Number(c.full) > 0 || Number(c.min) > 0);
    if (isCard && !(out[name] && 'isCard' in out[name])) out[name] = { ...out[name], isCard: true };
  }
  return out;
}

export function createStore(storage) {
  backupOnce(storage);
  const finance = readJSON(storage, KEYS.finance, {}) || {};
  finance.cards = finance.cards || {};
  const state = {
    items: readJSON(storage, KEYS.items, []) || [],
    history: readJSON(storage, KEYS.history, []) || [],
    updatedAt: Number(storage.getItem(KEYS.updated) || 0),
    finance,
    groups: deriveGroups(readJSON(storage, KEYS.groups, {}) || {}, finance),
  };
  fillDueMonth(state);
  const listeners = new Set();

  function persist() {
    storage.setItem(KEYS.items, JSON.stringify(state.items));
    storage.setItem(KEYS.history, JSON.stringify(state.history));
    storage.setItem(KEYS.updated, String(state.updatedAt));
    storage.setItem(KEYS.finance, JSON.stringify(state.finance));
    storage.setItem(KEYS.groups, JSON.stringify(state.groups));
  }
  const emit = (reason) => listeners.forEach((fn) => fn(reason));

  return {
    state,
    storage,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    /** เปลี่ยนข้อมูลจากผู้ใช้: อัปเดตเวลาแก้ไข บันทึก แล้วแจ้งหน้าจอและตัวซิงก์ */
    update(mutator, reason = 'local') {
      mutator(state);
      state.updatedAt = Date.now();
      persist();
      emit(reason);
    },

    /** ข้อมูลที่ส่งขึ้น data.json: รูปแบบเดิม + ช่องใหม่ groups, finance */
    snapshot() {
      const { items, history, updatedAt, groups, finance } = state;
      return { items, history, updatedAt, groups, finance };
    },

    /**
     * รับข้อมูลจาก GitHub มาแทนของในเครื่อง
     * ถ้าไฟล์บน GitHub ไม่มี groups/finance (เช่นแอปเวอร์ชันเก่าเพิ่งซิงก์ทับ) เก็บของในเครื่องไว้
     * คืนค่า true เมื่อในเครื่องมีของที่ GitHub ไม่มี และควรส่งกลับขึ้นไป
     */
    applyRemote(remote) {
      state.items = remote.items || [];
      state.history = remote.history || [];
      state.updatedAt = remote.updatedAt || 1;
      let needsPush = false;
      if (remote.finance) {
        state.finance = { ...remote.finance, cards: remote.finance.cards || {} };
      } else if (hasFinance(state.finance)) needsPush = true;
      if (remote.groups) state.groups = deriveGroups(remote.groups, state.finance);
      else if (Object.keys(state.groups).length) needsPush = true;
      fillDueMonth(state);
      persist();
      emit('remote');
      return needsPush;
    },

    touch() { state.updatedAt = Date.now(); persist(); },

    getSyncConfig() {
      const x = readJSON(storage, KEYS.sync, null);
      return x && x.owner && x.repo && x.token ? x : null;
    },
    setSyncConfig(cfg) { storage.setItem(KEYS.sync, JSON.stringify(cfg)); },
    getSyncedAt() { return Number(storage.getItem(KEYS.synced) || 0) || null; },
    setSyncedAt(ts) { storage.setItem(KEYS.synced, String(ts)); },
    saveConflictBackup(data) { storage.setItem(KEYS.conflict, JSON.stringify({ at: Date.now(), data })); },
  };
}

export function hasFinance(f) {
  if (!f) return false;
  return !!(Number(f.cash) || Number(f.buffer) || Number(f.income) || (f.debts || []).length || Object.keys(f.cards || {}).length);
}
