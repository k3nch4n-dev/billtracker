// รูปสรุปบิลของกลุ่ม ไว้ส่งให้คนที่ต้องจ่าย
import { html, raw } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { buildSummary, summaryFileName } from '../logic/summary.js';
import { drawSummary } from '../ui/summary-image.js';

/** มือถือ: เมนูแชร์มี "บันทึกรูปภาพ" และส่งเข้า LINE ได้ */
const canShareFile = (file) => matchMedia('(pointer: coarse)').matches && !!navigator.canShare && navigator.canShare({ files: [file] });

/** เบราว์เซอร์ในแอป LINE บน iPhone แชร์และดาวน์โหลดไฟล์ไม่ได้ ต้องแตะค้างที่รูป */
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('บันทึกรูปแล้ว');
}

let busy = false;
export async function openSummaryImage(ctx, name) {
  const data = buildSummary(ctx.store.state, name);
  if (!data || busy) return;
  busy = true;
  let canvas, file;
  try {
    canvas = await drawSummary(data);
    // ทำไฟล์ให้เสร็จก่อนเปิด sheet: iPhone ให้แชร์ได้เฉพาะตอนที่เพิ่งแตะปุ่ม รอทำไฟล์หลังแตะไม่ได้
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('no blob');
    file = new File([blob], summaryFileName(data), { type: 'image/png' });
  } catch { toast('ทำรูปไม่ได้ ลองอีกครั้ง'); return; } finally { busy = false; }

  const share = canShareFile(file);
  const hold = !share && isIOS();
  const { sheet, close } = openSheet(html`
    <h2>รูปสรุปบิล</h2>
    ${hold ? html`<p>แตะรูปค้างไว้เพื่อบันทึก</p>` : ''}
    <img class="summary-img" src="${raw(canvas.toDataURL('image/png'))}" alt="สรุปบิล ${name} ${data.month}">
    ${hold ? '' : html`<div class="btnrow is-stuck"><button type="button" class="btn primary" data-save>บันทึกรูป</button></div>`}`, { label: 'รูปสรุปบิล' });
  const save = sheet.querySelector('[data-save]');
  if (save) save.addEventListener('click', async () => {
    if (!share) { close(); download(file); return; }
    try { await navigator.share({ files: [file] }); } catch (err) {
      if (err && err.name !== 'AbortError') toast('แตะรูปค้างไว้เพื่อบันทึก');
    }
  });
}
