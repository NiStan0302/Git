const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getMonthMeta,
  getMonthDays,
  isWorkday,
  parseDateKey,
  toDateKey
} = require('../utils/calendar');

test('formats and parses date keys without timezone shifts', () => {
  assert.equal(toDateKey(2026, 2, 3), '2026-02-03');
  assert.deepEqual(parseDateKey('2026-02-03'), { year: 2026, month: 2, day: 3 });
  assert.equal(parseDateKey('2026-02-30'), null);
});

test('uses weekday count minus the selected 2026 holiday rules', () => {
  assert.equal(getMonthMeta(2026, 1).workingDays, 21);
  assert.equal(getMonthMeta(2026, 2).workingDays, 14);
  assert.equal(getMonthMeta(2026, 4).workingDays, 22);
  assert.equal(getMonthMeta(2026, 11).workingDays, 21);
});

test('all twelve monthly workday totals match the bundled 2026 calendar', () => {
  const expected = [21, 14, 22, 22, 20, 21, 23, 21, 21, 20, 21, 23];
  const actual = Array.from(
    { length: 12 },
    (_, index) => getMonthMeta(2026, index + 1).workingDays
  );
  assert.deepEqual(actual, expected);
});

test('weekend makeup days and weekend office days are never workdays', () => {
  assert.equal(isWorkday('2026-02-14'), false);
  assert.equal(isWorkday('2026-02-28'), false);
  assert.equal(isWorkday('2026-05-09'), false);
  assert.equal(isWorkday('2026-10-10'), false);
});

test('Spring Festival follows the full official break on weekdays', () => {
  for (let day = 16; day <= 20; day += 1) {
    assert.equal(isWorkday(`2026-02-${day}`), false);
  }
  assert.equal(isWorkday('2026-02-23'), false);
  assert.equal(isWorkday('2026-02-24'), true);
});

test('ordinary holidays remove only their statutory date', () => {
  assert.equal(isWorkday('2026-04-05'), false);
  assert.equal(isWorkday('2026-04-06'), true);
  assert.equal(isWorkday('2026-05-01'), false);
  assert.equal(isWorkday('2026-05-04'), true);
  assert.equal(isWorkday('2026-10-01'), false);
  assert.equal(isWorkday('2026-10-05'), true);
});

test('month days expose display metadata', () => {
  const days = getMonthDays(2026, 11);
  assert.equal(days.length, 30);
  assert.equal(days[0].dateKey, '2026-11-01');
  assert.equal(days[0].weekday, 0);
  assert.equal(days[0].isWeekend, true);
  assert.equal(days[3].isWorkday, true);
});

test('rejects months outside the bundled year', () => {
  assert.throws(() => getMonthMeta(2027, 1), /2026/);
});
