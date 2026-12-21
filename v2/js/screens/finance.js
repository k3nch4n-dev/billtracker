import { html } from '../ui/dom.js';
import { baht, sum } from '../logic/money.js';

export function render({ store }) {
  const { items, finance, groups } = store.state;
  const cash = Number(finance.cash) || 0, buffer = Number(finance.buffer) || 0, income = Number(finance.income) || 0;
  const remaining = sum(items.filter((i) => !i.paid));
  const left = cash - buffer - remaining;
  const ratio = income ? Math.round((sum(items) / income) * 100) : null;
  const cardNames = Object.keys(groups).filter((g) => groups[g].isCard);

  return html`<main class="screen" data-key="finance">
    <h1 class="title">การเงิน</h1>
    <div class="cols"><div>
    <section class="panel">
      <div class="sum-lbl">เงินพอจ่ายบิลที่เหลือไหม</div>
      ${cash ? html`<div class="amount-lg ${left >= 0 ? 'good' : 'bad'}">${left >= 0 ? `พอ เหลือ ${baht(left, { decimals: 0 })}` : `ขาด ${baht(-left, { decimals: 0 })}`}</div>`
        : html`<div class="amount-lg">ยังไม่ได้ใส่เงินที่มีตอนนี้</div><button type="button" class="btn primary" style="margin-top:12px" data-action="edit-finance">ใส่ตัวเลขการเงิน</button>`}
      <div class="sum-foot"><span>มีอยู่ <b>${baht(cash, { decimals: 0 })}</b></span><span>สำรอง <b>${baht(buffer, { decimals: 0 })}</b></span><span>ต้องจ่าย <b>${baht(remaining, { decimals: 0 })}</b></span></div>
    </section>
    ${ratio !== null ? html`<section class="panel">
      <div class="sum-top"><span>ภาระบิลต่อรายได้</span><b class="${ratio <= 40 ? 'tag ok' : ratio <= 50 ? 'tag soon' : 'tag late'}">${ratio}%</b></div>
      <div class="meter"><i class="${ratio <= 40 ? 'ok' : ratio <= 50 ? '' : 'high'}" style="width:${Math.min(ratio, 100)}%"></i><u></u></div>
      <div class="sum-lbl">เส้นดำคือ 40% ที่มักใช้เป็นเกณฑ์</div></section>` : ''}
    </div><div>
    <div class="sec">ตัวเลขของฉัน<span>แตะเพื่อแก้</span></div>
    <div class="list">
      <button type="button" class="kv" data-action="edit-finance"><span>เงินที่มีตอนนี้</span><b>${baht(cash, { decimals: 0 })}</b></button>
      <button type="button" class="kv" data-action="edit-finance"><span>เงินสำรองที่อยากเหลือไว้</span><b>${baht(buffer, { decimals: 0 })}</b></button>
      <button type="button" class="kv" data-action="edit-finance"><span>รายได้ต่อเดือน</span><b>${income ? baht(income, { decimals: 0 }) : '-'}</b></button>
    </div>
    <div class="sec">ยอดบัตรรอบนี้<span>ยอดเต็ม / ขั้นต่ำ</span></div>
    <div class="list">${cardNames.length ? cardNames.map((g) => {
      const c = (finance.cards || {})[g] || {};
      return html`<button type="button" class="kv" data-action="edit-group" data-group="${g}"><span>${g}</span><b>${c.full || c.min ? `${baht(c.full, { decimals: 0 })} / ${baht(c.min, { decimals: 0 })}` : 'ใส่ยอด'}</b></button>`;
    }) : html`<div class="empty">ยังไม่มีกลุ่มที่ตั้งว่าเป็นบัตรเครดิต</div>`}</div>
    </div></div>
  </main>`;
}
