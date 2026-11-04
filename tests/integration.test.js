const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateMonth } = require('../utils/attendance');

test('November 2026 example stays coherent across all metrics', () => {
  const records = {
    '2026-11-02': 'office',
    '2026-11-03': 'wfh',
    '2026-11-04': 'leave',
    '2026-11-05': 'leave',
    '2026-11-06': 'office'
  };
  const stats = calculateMonth({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records,
    ratio: 30
  });

  assert.equal(stats.baseWorkingDays, 21);
  assert.equal(stats.leaveDays, 2);
  assert.equal(stats.adjustedWorkingDays, 19);
  assert.equal(stats.target, 6);
  assert.equal(stats.officeDays, 2);
  assert.equal(stats.wfhDays, 1);
  assert.equal(stats.remainingToOffice, 4);
  assert.equal(stats.remainingWorkdays, 17);
});
