import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSetup, decodeSetup, setupLink } from '../v2/js/logic/setupcode.js';

const cfg = { owner: 'k3nch4n-dev', repo: 'billtracker-data', token: 'github_pat_ABC+/=_x', expires: '2027-03-01' };

test('round trip code and link', () => {
  const code = encodeSetup(cfg);
  assert.match(code, /^BT1-[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeSetup(code), cfg);
  const link = setupLink('https://x.github.io/billtracker/#/settings', cfg);
  assert.ok(link.startsWith('https://x.github.io/billtracker/#setup=BT1-'));
  assert.deepEqual(decodeSetup(link), cfg);
  assert.deepEqual(decodeSetup('  ' + code + '\n'), cfg);
});

test('no expiry gives empty string', () => {
  assert.equal(decodeSetup(encodeSetup({ ...cfg, expires: '' })).expires, '');
});

test('rejects junk', () => {
  for (const s of ['', null, 'hello', 'BT1-!!!', 'BT1-' + Buffer.from('{"o":"a"}').toString('base64url'), 'BT1-' + Buffer.from('nope').toString('base64url')])
    assert.equal(decodeSetup(s), null);
});
