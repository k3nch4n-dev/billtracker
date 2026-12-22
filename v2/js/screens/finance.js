import { html } from '../ui/dom.js';
import { baht, sum } from '../logic/money.js';
import { countedItems } from '../logic/totals.js';
import { eyeButton } from './common.js';
import { cardAmounts } from '../logic/card.js';

export function render({ store }) {
  const { items, finance, groups } = store.state;
  const cash = Number(finance.cash) || 0, buffer = Number(finance.buffer) || 0, income = Number(finance.income) || 0;
  const mine = countedItems(items, groups);
  const remaining = sum(mine.filter((i) => !i.paid));
  const left = cash - buffer - remaining;
  const ratio = income ? Math.round((sum(mine) / income) * 100) : null;
  const cardNames = Object.keys(groups).filter((g) => groups[g].isCard);

  return html`<main class="screen" data-key="finance">
    <h1 class="title">การเงิน</h1>
    <div class="cols"><div>
    <section class="panel" aria-labelledby="fin-q">
      <div class="sum-lbl" id="fin-q">เงินพอจ่ายบิลที่เหลือไหม</div>
      ${cash ? html`<div class="amount-row"><div class="amount-lg ${left >= 0 ? 'good' : 'bad'}">${left >= 0 ? `พอ เหลือ ${baht(left, { decimals: 0 })}` : `ขาด ${baht(-left, { decimals: 0 })}`}</div>${eyeButton()}</div>
      <dl class="figs">
        <div><dt>มีอยู่</dt><dd>${baht(cash, { decimals: 0 })}</dd></div>
        <div><dt>กันสำรอง</dt><dd>${baht(buffer, { decimals: 0 })}</dd></div>
        <div><dt>ต้องจ่ายอีก</dt><dd>${baht(remaining, { decimals: 0 })}</dd></div>
      </dl>`
      : html`<p class="fin-empty">ใส่เงินที่มีตอนนี้ แล้วแอปจะบอกว่าพอจ่ายบิลที่เหลือ ${baht(remaining, { decimals: 0 })} ไหม</p>
      <button type="button" class="btn primary" data-action="edit-finance">ใส่เงินที่มีตอนนี้</button>`}
    </section>
    ${ratio !== null ? html`<section class="panel" aria-labelledby="fin-ratio">
      <div class="panel-row"><span class="sum-lbl" id="fin-ratio">ภาระบิลต่อรายได้</span><b class="${ratio <= 40 ? 'tag ok' : ratio <= 50 ? 'tag soon' : 'tag late'}">${ratio}%</b></div>
      <div class="meter" aria-hidden="true"><i class="${ratio <= 40 ? 'ok' : ratio <= 50 ? '' : 'high'}" style="width:${Math.min(ratio, 100)}%"></i><u></u></div>
      <div class="sum-lbl">ขีดบนแถบคือ 40% ที่มักใช้เป็นเกณฑ์</div></section>` : ''}
    </div><div>
    <h2 class="sec">ตัวเลขของฉัน<span>แตะเพื่อแก้</span></h2>
    <div class="list">
      <button type="button" class="kv" data-action="edit-finance"><span>เงินที่มีตอนนี้</span><b>${baht(cash, { decimals: 0 })}</b></button>
      <button type="button" class="kv" data-action="edit-finance"><span>เงินสำรองที่อยากเหลือไว้</span><b>${baht(buffer, { decimals: 0 })}</b></button>
      <button type="button" class="kv" data-action="edit-finance"><span>รายได้ต่อเดือน</span><b>${income ? baht(income, { decimals: 0 }) : '-'}</b></button>
    </div>
    <h2 class="sec">ยอดบัตรรอบนี้<span>ยอดเต็ม / ขั้นต่ำ</span></h2>
    <div class="list">${cardNames.length ? cardNames.map((g) => {
      const c = cardAmounts(store.state, g);
      return html`<button type="button" class="kv" data-action="edit-group" data-group="${g}"><span>${g}${c.fullEst || c.minEst ? html`<small class="est">ประมาณจากบิลในกลุ่ม</small>` : ''}</span><b>${baht(c.full, { decimals: 0 })} / ${baht(c.min, { decimals: 0 })}</b></button>`;
    }) : html`<div class="empty">ยังไม่มีบัตรเครดิต ตั้งได้ที่ "ตั้งค่ากลุ่ม" ในหน้ากลุ่มนั้น</div>`}</div>
    </div></div>
  </main>`;
}
