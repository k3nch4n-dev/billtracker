// ย่อรูปของผู้ใช้เป็นโลโก้สี่เหลี่ยมเล็กๆ ในเครื่อง ก่อนเก็บและซิงก์
import { MAX_LOGO_CHARS } from '../logic/logo.js';

const SIZE = 128;

function load(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดรูปนี้ไม่ได้')); };
    img.src = url;
  });
}

/** สีพื้นของรูป ถ้ามุมทั้งสี่สีใกล้กัน (มักเป็นโลโก้) คืน null ถ้าเป็นรูปถ่ายทั่วไป */
function flatBackground(img) {
  const n = 16;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, n, n);
  const at = (x, y) => [...g.getImageData(x, y, 1, 1).data];
  const corners = [at(0, 0), at(n - 1, 0), at(0, n - 1), at(n - 1, n - 1)];
  if (corners.every((p) => p[3] < 40)) return '#FFFFFF'; // พื้นใส
  const [a] = corners;
  const same = corners.every((p) => p[3] > 215 && [0, 1, 2].every((i) => Math.abs(p[i] - a[i]) < 24));
  return same ? `rgb(${a[0]}, ${a[1]}, ${a[2]})` : null;
}

/** คืน data URL ของรูปย่อ: โลโก้พื้นเรียบเห็นครบทั้งรูป รูปถ่ายตัดกลางให้เต็มกรอบ */
export async function fileToLogo(file) {
  const img = await load(file);
  const w = img.naturalWidth || SIZE, h = img.naturalHeight || SIZE; // SVG บางไฟล์ไม่บอกขนาด
  const bg = flatBackground(img);
  const scale = (bg && w !== h ? Math.min : Math.max)(SIZE / w, SIZE / h);
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.fillStyle = bg || '#FFFFFF';
  g.fillRect(0, 0, SIZE, SIZE);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, (SIZE - w * scale) / 2, (SIZE - h * scale) / 2, w * scale, h * scale);
  for (const q of [0.88, 0.75, 0.6, 0.4]) {
    const out = c.toDataURL('image/jpeg', q);
    if (out.length <= MAX_LOGO_CHARS) return out;
  }
  throw new Error('รูปนี้ละเอียดเกินไป ลองรูปอื่น');
}
