import { html, raw } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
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

  const kv = (action, group, label, value) => html`<button type="button" class="kv" data-action="${action}" data-group="${group}"><span>${label}</span><b>${value}${raw(ICONS.next)}</b></button>`;

  return html`<main class="screen" data-key="finance">
    <h1 class="title">การเงิน</h1>
    <div class="cols"><div>
    <section class="card pad" aria-labelledby="fin-q">
      <div class="soft" id="fin-q">เงินพอจ่ายบิลที่เหลือไหม</div>
      ${cash ? html`<div class="card-row"><div class="amount-lg ${left >= 0 ? 'good' : 'bad'}">${left >= 0 ? `พอ เหลือ ${baht(left, { decimals: 0 })}` : `ขาด ${baht(-left, { decimals: 0 })}`}</div>${eyeButton('')}</div>
      <dl class="figs">
        <div><dt>มีอยู่</dt><dd>${baht(cash, { decimals: 0 })}</dd></div>
        <div><dt>กันสำรอง</dt><dd>${baht(buffer, { decimals: 0 })}</dd></div>
        <div><dt>ต้องจ่ายอีก</dt><dd>${baht(remaining, { decimals: 0 })}</dd></div>
      </dl>`
      : html`<div class="amount-lg">ต้องจ่ายอีก ${baht(remaining, { decimals: 0 })}</div>
      <div class="btnrow"><button type="button" class="btn primary" data-action="edit-finance">ใส่เงินที่มีตอนนี้</button></div>`}
    </section>
    ${ratio !== null ? html`<section class="card pad" aria-labelledby="fin-ratio">
      <div class="card-row"><span class="soft" id="fin-ratio">ภาระบิลต่อรายได้</span><b class="status ${ratio <= 40 ? 'ok' : ratio <= 50 ? 'soon' : 'late'}">${ratio}%</b></div>
      <div class="meter" aria-hidden="true"><i class="${ratio <= 40 ? 'ok' : ratio <= 50 ? '' : 'high'}" style="width:${Math.min(ratio, 100)}%"></i><u></u></div>
      <div class="soft">ไม่ควรเกิน 40%</div></section>` : ''}
    </div><div>
    <section class="card">
      <h2 class="card-head">ตัวเลขของฉัน</h2>
      ${kv('edit-finance', '', 'เงินที่มีตอนนี้', baht(cash, { decimals: 0 }))}
      ${kv('edit-finance', '', 'กันสำรอง', baht(buffer, { decimals: 0 }))}
      ${kv('edit-finance', '', 'รายได้ต่อเดือน', income ? baht(income, { decimals: 0 }) : '-')}
    </section>
    <section class="card">
      <h2 class="card-head">ยอดบัตรรอบนี้<span>ยอดเต็ม / ขั้นต่ำ</span></h2>
      ${cardNames.length ? cardNames.map((g) => {
        const c = cardAmounts(store.state, g);
        return kv('edit-group', g, html`${g}${c.fullEst || c.minEst ? html`<small>ยอดประมาณ</small>` : ''}`, `${baht(c.full, { decimals: 0 })} / ${baht(c.min, { decimals: 0 })}`);
      }) : html`<div class="empty">ยังไม่มีบัตร เพิ่มได้ที่ตั้งค่ากลุ่ม</div>`}
    </section>
    </div></div>
  </main>`;
}
