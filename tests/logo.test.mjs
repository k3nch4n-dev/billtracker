import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseLogo, initials, LOGO_BRANDS, MAX_LOGO_CHARS } from '../v2/js/logic/logo.js';
import { logoTile } from '../v2/js/ui/logo.js';
import { saveGroup } from '../v2/js/logic/items.js';

const IMG = 'data:image/jpeg;base64,/9j/4AAQ==';
const st = () => ({ items: [{ id: 'a', name: 'x', group: 'KTC', amount: 1 }], groups: { KTC: { logo: 'icon:card' } }, finance: { cards: {} } });

test('initials: ใช้คำอังกฤษสั้น หรือพยัญชนะไทยตัวแรก', () => {
  assert.equal(initials('บัตร KTC'), 'KTC');
  assert.equal(initials('บัตร UOB One'), 'UOB');
  assert.equal(initials('Shopee'), 'S');
  assert.equal(initials('เน็ตบ้าน'), 'น');
  assert.equal(initials(''), '?');
});

test('parseLogo: รับเฉพาะค่าที่รู้จัก', () => {
  assert.equal(parseLogo('icon:home').kind, 'icon');
  assert.equal(parseLogo('brand:shopee').label, 'Shopee');
  assert.equal(parseLogo(IMG).src, IMG);
  for (const bad of [undefined, '', 'icon:nope', 'icon:constructor', 'https://x.test/a.png', 'data:image/svg+xml;base64,AAAA', IMG + '" onerror="x', 'data:image/jpeg;base64,' + 'A'.repeat(MAX_LOGO_CHARS)]) assert.equal(parseLogo(bad), null);
});

test('logoTile: ค่าแปลกกลายเป็นตัวอักษร ไม่หลุดเป็น HTML', () => {
  assert.match(logoTile('<img>', '<b>').toString(), />B</);
  assert.match(logoTile(IMG, 'x').toString(), /<img src="data:image\/jpeg/);
});

test('saveGroup: ตั้ง ล้าง และย้ายโลโก้ตามชื่อใหม่', () => {
  const s = st();
  saveGroup(s, 'KTC', { name: 'KTC', due: '' });
  assert.equal(s.groups.KTC.logo, 'icon:card');
  saveGroup(s, 'KTC', { name: 'บัตร', due: '', logo: IMG });
  assert.equal(s.groups['บัตร'].logo, IMG);
  saveGroup(s, 'บัตร', { name: 'บัตร', due: '', logo: '' });
  assert.equal('logo' in s.groups['บัตร'], false);
});

test('โลโก้แบรนด์: ไฟล์มีอยู่จริงและเก็บไว้ใช้ตอนไม่มีเน็ต', () => {
  const sw = readFileSync('sw.js', 'utf8');
  for (const { src } of Object.values(LOGO_BRANDS)) if (src) { assert.ok(existsSync(src), src); assert.ok(sw.includes(src), src); }
});
