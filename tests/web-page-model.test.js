const test = require('node:test');
const assert = require('node:assert/strict');
const { createInitialView, moveMonth } = require('../web/web-model');

test('defaults to the current month inside 2026 and 2027', () => {
  const result = createInitialView({
    now: new Date('2027-03-15T08:00:00+08:00'),
    state: {
      records: {},
      settings: { targetRatio: 30, lastReminderDate: '' }
    }
  });
  assert.deepEqual(result.selected, { year: 2027, month: 3 });
  assert.equal(result.coverageNotice, '');
});

test('outside covered years defaults to December 2027 with a notice', () => {
  const result = createInitialView({
    now: new Date('2028-01-02T08:00:00+08:00'),
    state: {
      records: {},
      settings: { targetRatio: 30, lastReminderDate: '' }
    }
  });
  assert.deepEqual(result.selected, { year: 2027, month: 12 });
  assert.match(result.coverageNotice, /2026.*2027/);
});

test('month movement crosses year boundaries and stops at supported edges', () => {
  assert.deepEqual(moveMonth({ year: 2026, month: 12 }, 1), {
    year: 2027,
    month: 1
  });
  assert.deepEqual(moveMonth({ year: 2027, month: 1 }, -1), {
    year: 2026,
    month: 12
  });
  assert.deepEqual(moveMonth({ year: 2026, month: 1 }, -1), {
    year: 2026,
    month: 1
  });
  assert.deepEqual(moveMonth({ year: 2027, month: 12 }, 1), {
    year: 2027,
    month: 12
  });
});
