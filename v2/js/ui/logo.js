// วาดโลโก้กลุ่ม เป็นของตกแต่ง ชื่อกลุ่มอยู่ข้างๆ เสมอ จึงซ่อนจากโปรแกรมอ่านหน้าจอ
import { html, raw } from './dom.js';
import { parseLogo, initials } from '../logic/logo.js';

export function logoTile(value, name, cls = '') {
  const l = parseLogo(value);
  if (!l) {
    const t = initials(name);
    return html`<span class="logo ${cls}" data-len="${t.length}" aria-hidden="true">${t}</span>`;
  }
  if (l.kind === 'image') return html`<span class="logo image ${cls}" aria-hidden="true"><img src="${l.src}" alt=""></span>`;
  if (l.paths) return html`<span class="logo brand full ${cls}" style="background:${l.bg}" aria-hidden="true">${raw(`<svg viewBox="0 0 ${l.box} ${l.box}">${l.paths.map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')}</svg>`)}</span>`;
  if (l.kind === 'brand') return html`<span class="logo brand ${cls}" style="background:${l.bg}" aria-hidden="true">${raw(`<svg viewBox="0 0 24 24" fill="currentColor"><path d="${l.d}"/></svg>`)}</span>`;
  return html`<span class="logo icon ${cls}" aria-hidden="true">${raw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${l.d}"/></svg>`)}</span>`;
}
