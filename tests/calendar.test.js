const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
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

test('all twelve monthly workday totals cover both supported years', () => {
  const expected2026 = [21, 14, 22, 22, 20, 21, 23, 21, 21, 20, 21, 23];
  const expected2027 = [20, 14, 23, 21, 21, 21, 22, 22, 21, 20, 22, 23];
  const totals = (year) => Array.from(
    { length: 12 },
    (_, index) => getMonthMeta(year, index + 1).workingDays
  );
  assert.deepEqual(totals(2026), expected2026);
  assert.deepEqual(totals(2027), expected2027);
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

test('2027 Spring Festival follows the full official period', () => {
  for (const dateKey of [
    '2027-02-05',
    '2027-02-08',
    '2027-02-09',
    '2027-02-10',
    '2027-02-11',
    '2027-02-12'
  ]) {
    assert.equal(isWorkday(dateKey), false);
  }
  assert.equal(isWorkday('2027-02-15'), true);
  assert.equal(isWorkday('2027-01-31'), false);
  assert.equal(isWorkday('2027-02-14'), false);
});

test('2027 ordinary holidays remove only their statutory dates', () => {
  assert.equal(isWorkday('2027-04-05'), false);
  assert.equal(isWorkday('2027-04-06'), true);
  assert.equal(isWorkday('2027-06-09'), false);
  assert.equal(isWorkday('2027-09-15'), false);
  assert.equal(isWorkday('2027-10-01'), false);
  assert.equal(isWorkday('2027-10-04'), true);
});

test('rejects years outside 2026 and 2027', () => {
  assert.throws(() => getMonthMeta(2025, 1), /2026|2027/);
  assert.throws(() => getMonthMeta(2028, 1), /2026|2027/);
});

test('calendar modules expose browser globals without CommonJS', () => {
  const context = {};
  context.globalThis = context;
  for (const file of [
    'config/holidays-2026.js',
    'config/holidays-2027.js',
    'config/holidays.js',
    'utils/calendar.js'
  ]) {
    vm.runInNewContext(
      fs.readFileSync(path.join(__dirname, '..', file), 'utf8'),
      context
    );
  }
  assert.equal(context.AttendanceCalendar.isWorkday('2027-02-15'), true);
  assert.deepEqual(
    Array.from(context.AttendanceCalendar.SUPPORTED_YEARS),
    [2026, 2027]
  );
});
