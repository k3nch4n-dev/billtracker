// วาดรูปสรุปบิลของกลุ่มด้วย canvas
// ใช้สีโหมดสว่างเสมอ เพราะรูปถูกส่งไปเปิดในแชตของคนอื่น (ค่าสีตรงกับ css/tokens.css)
import { parseLogo, initials } from '../logic/logo.js';
import { realBaht } from '../logic/money.js';

const C = { primary: '#046ad6', soft: '#ebf4ff', mist: '#dbedff', canvas: '#f5f6f8', card: '#ffffff', fill: '#f0f1f4', ink: '#101114', inkSoft: '#62656d', paid: '#027d4a', paidSoft: '#dff7ed', late: '#d12004' };
const W = 430, SCALE = 3, M = 20, PAD = 20;
const L = M + PAD, R = W - M - PAD; // ขอบซ้ายขวาของเนื้อหาในการ์ด
const font = (size, weight = 500) => `${weight} ${size}px "Google Sans", system-ui, sans-serif`;

function text(g, s, x, y, { size = 16, weight = 500, color = C.ink, align = 'left' } = {}) {
  g.font = font(size, weight);
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(s, x, y);
  return g.measureText(s).width;
}

function box(g, x, y, w, h, r, color) {
  const k = Math.min(r, w / 2, h / 2);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k); g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k); g.arcTo(x, y, x + w, y, k);
  g.fill();
}

/** ตัดคำไทยให้พอดีความกว้าง ไม่เกิน max บรรทัด */
function wrap(g, s, width, max = 2) {
  const parts = globalThis.Intl && Intl.Segmenter
    ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(s)].map((x) => x.segment) : s.split(/(?=\s)/);
  const fits = (t) => g.measureText(t).width <= width;
  const lines = [''];
  for (const p of parts) {
    const cur = lines.at(-1);
    if (!cur || fits(cur + p)) lines[lines.length - 1] = cur + p;
    else lines.push(p.trimStart());
  }
  const out = lines.slice(0, max);
  if (lines.length > max) out[max - 1] += '…';
  return out.map((l) => {
    if (fits(l)) return l;
    const ch = [...l.replace(/…$/, '')];
    while (ch.length && !fits(ch.join('') + '…')) ch.pop();
    return ch.join('') + '…';
  });
}

/** แถวบิล: ชื่อ ยอด และแถบงวดผ่อน คืน y ถัดไป */
function billRow(g, r, y, { muted = false, amount = realBaht(r.amount) } = {}) {
  g.font = font(16, 600);
  const amountW = g.measureText(amount).width;
  const names = wrap(g, r.name, R - L - amountW - 16);
  text(g, amount, R, y + 18, { weight: 600, align: 'right', color: muted ? C.inkSoft : C.ink });
  for (const n of names) { text(g, n, L, y + 18, { weight: 600, color: muted ? C.inkSoft : C.ink }); y += 23; }
  if (r.term && !muted) {
    const { current, total, isLast } = r.term;
    box(g, L, y + 10, 96, 6, 3, C.fill);
    box(g, L, y + 10, Math.max(6, 96 * Math.min(1, current / total)), 6, 3, isLast ? C.paid : C.primary);
    text(g, `${isLast ? 'งวดสุดท้าย' : 'งวด'} ${current}/${total}`, L + 106, y + 18, { size: 14, weight: isLast ? 600 : 400, color: isLast ? C.paid : C.inkSoft });
    y += 24;
  }
  return y + 14;
}

/** วาดทั้งรูป คืนความสูง เรียกสองรอบ: รอบแรกวัดความสูง รอบสองวาดจริง (height มีค่า) */
function paint(g, s, logo, height) {
  g.textBaseline = 'alphabetic';
  if (height) {
    g.fillStyle = C.canvas; g.fillRect(0, 0, W, height);
    const bg = g.createLinearGradient(0, 0, 0, 340);
    bg.addColorStop(0, C.mist); bg.addColorStop(1, C.canvas);
    g.fillStyle = bg; g.fillRect(0, 0, W, 340);
  }
  // การ์ดต้องรู้ความสูงก่อนวาดพื้น จึงวาดเนื้อหาสองรอบเหมือนกัน
  const card = (y, body) => {
    const end = body(y + PAD);
    box(g, M, y, W - 2 * M, end - y, 28, C.card);
    body(y + PAD);
    return end + 16;
  };

  // หัว
  let y = 28;
  logo(g, M, y, 52);
  text(g, 'สรุปบิล ' + s.month, M + 66, y + 18, { size: 14, weight: 400, color: C.inkSoft });
  g.font = font(22, 700);
  text(g, wrap(g, s.name, W - 2 * M - 66, 1)[0], M + 66, y + 45, { size: 22, weight: 700 });
  y += 80;

  // ยอดรวม
  y = card(y, (t) => {
    const done = !s.count;
    text(g, done ? 'จ่ายครบแล้ว' : 'ต้องจ่ายทั้งหมด', L, t + 14, { size: 16, weight: 600, color: done ? C.paid : C.inkSoft });
    const total = realBaht(done ? s.paid.total : s.left);
    g.font = font(46, 700);
    const size = Math.min(46, 46 * (R - L) / g.measureText(total).width);
    text(g, total, L, t + 66, { size, weight: 700, color: done ? C.paid : C.primary });
    t += 88;
    if (done) return t + 4;
    if (s.days.length > 1) {
      // แถบเทียบยอดของแต่ละวัน
      const max = Math.max(...s.days.map((d) => d.total));
      g.font = font(15, 600);
      const labelW = Math.max(...s.days.map((d) => g.measureText(d.label).width)) + 12;
      const amountW = Math.max(...s.days.map((d) => g.measureText(realBaht(d.total)).width)) + 12;
      const track = R - L - labelW - amountW;
      t += 8;
      for (const d of s.days) {
        text(g, d.label, L, t + 17, { size: 15, weight: 600, color: d.late ? C.late : C.ink });
        box(g, L + labelW, t + 5, Math.max(14, track * d.total / max), 14, 7, d.late ? C.late : C.primary);
        text(g, realBaht(d.total), R, t + 17, { size: 15, weight: 600, align: 'right' });
        t += 32;
      }
    }
    return t + 10;
  });

  // รายการ แยกการ์ดตามวันที่ต้องจ่าย
  const head = (t, label, note, color, bg) => {
    g.font = font(15, 700);
    const w = g.measureText(label).width + 28;
    box(g, L, t, w, 32, 16, bg);
    text(g, label, L + 14, t + 21, { size: 15, weight: 700, color });
    text(g, note, R, t + 21, { size: 14, weight: 400, color: C.inkSoft, align: 'right' });
    return t + 48;
  };
  for (const d of s.days) {
    y = card(y, (t) => {
      const label = d.late ? 'เลยกำหนด ' + d.label : d.label === 'ไม่ระบุวัน' ? d.label : 'จ่ายวันที่ ' + d.label;
      t = head(t, label, `${d.rows.length} รายการ`, d.late ? '#ffffff' : C.primary, d.late ? C.late : C.soft);
      for (const r of d.rows) t = billRow(g, r, t);
      return t + 2;
    });
  }
  if (s.paid.rows.length) {
    y = card(y, (t) => {
      t = head(t, 'จ่ายแล้ว', `${s.paid.rows.length} รายการ`, C.paid, C.paidSoft);
      for (const r of s.paid.rows) t = billRow(g, r, t, { muted: true });
      return t + 2;
    });
  }
  if (s.later.length) {
    y = card(y, (t) => {
      t = head(t, 'ยังไม่ต้องจ่าย', `${s.later.length} รายการ`, C.inkSoft, C.fill);
      for (const r of s.later) t = billRow(g, r, t, { muted: true, amount: '' });
      return t + 2;
    });
  }
  return y + 12;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** เตรียมโลโก้กลุ่ม คืนฟังก์ชันวาด โหลดรูปไม่ได้ใช้ตัวอักษรแทน */
async function logoPainter(value, name) {
  const l = parseLogo(value);
  const img = l && l.src ? await loadImage(l.src) : null;
  return (g, x, y, size) => {
    box(g, x, y, size, size, 16, (l && l.bg) || C.card);
    if (img) {
      g.save();
      g.beginPath();
      g.arc(x + size / 2, y + size / 2, size / 2, 0, 7); // รูปถ่ายเต็มกรอบเป็นวงกลม
      if (l.kind === 'image') g.clip();
      const max = size * (l.inset ? 0.7 : 1);
      const w = img.naturalWidth || size, h = img.naturalHeight || size;
      const k = Math.min(max / w, max / h);
      g.drawImage(img, x + (size - w * k) / 2, y + (size - h * k) / 2, w * k, h * k);
      g.restore();
    } else if (l && l.d) {
      const k = size * 0.54 / 24;
      g.save();
      g.translate(x + size * 0.23, y + size * 0.23);
      g.scale(k, k);
      const p = new Path2D(l.d);
      if (l.kind === 'brand') { g.fillStyle = '#ffffff'; g.fill(p); } else {
        g.strokeStyle = C.primary; g.lineWidth = 1.9; g.lineCap = g.lineJoin = 'round'; g.stroke(p);
      }
      g.restore();
    } else text(g, initials(name), x + size / 2, y + size / 2 + 6, { size: 18, weight: 700, color: C.primary, align: 'center' });
  };
}

/** คืน canvas ของรูปสรุป (ข้อมูลจาก logic/summary.js) */
export async function drawSummary(s) {
  // canvas ไม่รอฟอนต์เอง ต้องโหลดชุดอักษรไทยและตัวเลขให้ครบก่อน ถ้าไม่มีเน็ตใช้ฟอนต์ของเครื่อง
  const sample = 'กิ๊กจิ ฿0123456789 Aa…';
  const fonts = document.fonts ? Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(font(16, w), sample))).catch(() => {}) : null;
  const [logo] = await Promise.all([logoPainter(s.logo, s.name), Promise.race([fonts, new Promise((r) => setTimeout(r, 2000))])]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d');
  const height = Math.ceil(paint(g, s, logo, 0));
  canvas.width = W * SCALE;
  canvas.height = height * SCALE;
  g.scale(SCALE, SCALE);
  paint(g, s, logo, height);
  return canvas;
}
