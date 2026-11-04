const test = require('node:test');
const assert = require('node:assert/strict');
const { getReminderText } = require('../utils/reminder');

test('prompts on an unrecorded workday', () => {
  assert.match(getReminderText({
    isWorkday: true,
    status: 'none',
    remainingToOffice: 4
  }), /请记录今天/);
});

test('reports today status and remaining office days', () => {
  assert.equal(getReminderText({
    isWorkday: true,
    status: 'wfh',
    remainingToOffice: 3
  }), '今天已记录为 WFH，还需到岗 3 天');
});

test('does not ask for a record on rest days', () => {
  assert.equal(getReminderText({
    isWorkday: false,
    status: 'none',
    remainingToOffice: 3
  }), '今天休息，无需记录');
});

const { claimDailyReminder } = require('../utils/reminder');

test('claims only the first visit on a date', () => {
  assert.deepEqual(
    claimDailyReminder({ lastReminderDate: '', todayKey: '2026-11-04' }),
    { shouldRemind: true, nextReminderDate: '2026-11-04' }
  );
  assert.deepEqual(
    claimDailyReminder({ lastReminderDate: '2026-11-04', todayKey: '2026-11-04' }),
    { shouldRemind: false, nextReminderDate: '2026-11-04' }
  );
  assert.deepEqual(
    claimDailyReminder({ lastReminderDate: '2026-11-03', todayKey: '2026-11-04' }),
    { shouldRemind: true, nextReminderDate: '2026-11-04' }
  );
});
