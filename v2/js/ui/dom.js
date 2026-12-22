// สร้าง HTML อย่างปลอดภัย: ค่าที่ใส่ใน html`` ถูก escape เสมอ ยกเว้นห่อด้วย raw()
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s));

function part(v) {
  if (v == null || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return escape(v);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    // aria-checked="${false}" ต้องได้คำว่า false ไม่ใช่ค่าว่าง
    out += (v === false && /\saria-[a-z]+="$/.test(strings[i]) ? 'false' : part(v)) + strings[i + 1];
  });
  return new Raw(out);
}

export const $ = (sel, root = document) => root.querySelector(sel);
