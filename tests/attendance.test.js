const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateMonth } = require('../utils/attendance');

function month(records = {}, ratio = 30) {
  return calculateMonth({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records,
    ratio
  });
}

test('21 workdays with no leave requires 7 office days', () => {
  assert.equal(month().target, 7);
});

test('one and two leave days produce targets 6 and 6', () => {
  assert.equal(month({ '2026-11-02': 'leave' }).target, 6);
  assert.equal(month({ '2026-11-02': 'leave', '2026-11-03': 'leave' }).target, 6);
});

test('office, WFH, leave, and remaining totals are calculated separately', () => {
  const stats = month({
    '2026-11-02': 'office',
    '2026-11-03': 'wfh',
    '2026-11-05': 'leave',
    '2026-11-06': 'office'
  });
  assert.equal(stats.officeDays, 2);
  assert.equal(stats.wfhDays, 1);
  assert.equal(stats.leaveDays, 1);
  assert.equal(stats.target, 6);
  assert.equal(stats.remainingToOffice, 4);
});

test('over-completion clamps remaining office days to zero', () => {
  const records = {};
  for (const day of [2, 3, 4, 5, 6, 9, 10, 11]) {
    records[`2026-11-${String(day).padStart(2, '0')}`] = 'office';
  }
  assert.equal(month(records).remainingToOffice, 0);
});

test('remaining workdays start tomorrow and exclude future leave only', () => {
  const records = {
    '2026-11-03': 'leave',
    '2026-11-04': 'leave',
    '2026-11-05': 'leave',
    '2026-11-06': 'wfh'
  };
  assert.equal(month(records).remainingWorkdays, 17);
});

test('future office and WFH records are included immediately', () => {
  const stats = month({
    '2026-11-20': 'office',
    '2026-11-23': 'wfh'
  });
  assert.equal(stats.officeDays, 1);
  assert.equal(stats.wfhDays, 1);
});

test('ratio changes use the configured percentage', () => {
  assert.equal(month({}, 50).target, 11);
});

test('leave above available workdays clamps the target to zero', () => {
  const records = {};
  for (let day = 1; day <= 30; day += 1) {
    records[`2026-11-${String(day).padStart(2, '0')}`] = 'leave';
  }
  const stats = month(records);
  assert.equal(stats.adjustedWorkingDays, 0);
  assert.equal(stats.target, 0);
});
