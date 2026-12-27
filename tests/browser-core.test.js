const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function browserContext() {
  const context = {
    console,
    Set,
    Object,
    Array,
    Date,
    Math,
    JSON,
    Number,
    String,
    RegExp
  };
  context.globalThis = context;
  for (const file of [
    'config/holidays-2026.js',
    'config/holidays-2027.js',
    'config/holidays.js',
    'utils/calendar.js',
    'utils/attendance.js',
    'utils/settings.js',
    'utils/reminder.js',
    'utils/month-view.js',
    'utils/storage.js'
  ]) {
    vm.runInNewContext(
      fs.readFileSync(path.join(__dirname, '..', file), 'utf8'),
      context
    );
  }
  return context;
}

test('browser globals calculate the existing November example', () => {
  const context = browserContext();
  const stats = context.AttendanceCore.calculateMonth({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records: {
      '2026-11-02': 'office',
      '2026-11-03': 'wfh',
      '2026-11-04': 'leave',
      '2026-11-05': 'leave'
    },
    ratio: 30
  });
  assert.equal(stats.target, 6);
  assert.equal(stats.remainingWorkdays, 17);
});

test('browser view model generates 2027 calendar cells', () => {
  const context = browserContext();
  const view = context.AttendanceMonthView.buildMonthView({
    year: 2027,
    month: 2,
    todayKey: '2027-02-01',
    records: {},
    ratio: 30
  });
  assert.equal(view.stats.baseWorkingDays, 14);
  assert.equal(
    view.cells.some((cell) => cell.dateKey === '2027-02-05'),
    true
  );
});
