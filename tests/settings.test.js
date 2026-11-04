const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRatio } = require('../utils/settings');

test('accepts ratio input with zero or one decimal place', () => {
  assert.deepEqual(parseRatio('30'), { ok: true, value: 30 });
  assert.deepEqual(parseRatio('30.5'), { ok: true, value: 30.5 });
  assert.deepEqual(parseRatio('100.0'), { ok: true, value: 100 });
  assert.deepEqual(parseRatio('0'), { ok: true, value: 0 });
});

test('rejects malformed or out-of-range ratio input', () => {
  assert.equal(parseRatio('30.55').ok, false);
  assert.equal(parseRatio('-1').ok, false);
  assert.equal(parseRatio('101').ok, false);
  assert.equal(parseRatio('abc').ok, false);
  assert.equal(parseRatio('').ok, false);
});
