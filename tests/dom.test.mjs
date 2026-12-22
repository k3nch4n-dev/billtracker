import test from 'node:test';
import assert from 'node:assert/strict';
import { html } from '../v2/js/ui/dom.js';

test('false ใน aria-* เป็นคำว่า false ส่วนที่อื่นไม่แสดงอะไร', () => {
  assert.equal(html`<b aria-pressed="${false}">${false}x</b>`.toString(), '<b aria-pressed="false">x</b>');
  assert.equal(html`<b aria-pressed="${true}" class="${false}"></b>`.toString(), '<b aria-pressed="true" class=""></b>');
});
