const test = require('node:test');
const assert = require('node:assert/strict');
const { createBackup, parseBackup } = require('../utils/backup');

const state = {
  schemaVersion: 1,
  records: {
    '2026-11-02': 'office',
    '2027-01-04': 'wfh'
  },
  settings: { targetRatio: 30, lastReminderDate: '2026-11-02' }
};

test('backup excludes derived data and reminder date', () => {
  const backup = createBackup(state, new Date('2026-11-09T08:00:00.000Z'));
  assert.equal(backup.app, 'attendance-helper-web');
  assert.equal(backup.schemaVersion, 1);
  assert.deepEqual(backup.records, state.records);
  assert.equal(backup.settings.targetRatio, 30);
  assert.equal('lastReminderDate' in backup.settings, false);
});

test('valid backup restores records and clears the reminder date', () => {
  const backup = createBackup(state);
  const result = parseBackup(JSON.stringify(backup));
  assert.equal(result.ok, true);
  assert.deepEqual(result.state.records, state.records);
  assert.equal(result.state.settings.lastReminderDate, '');
});

const invalidBackups = [
  ['wrong app', { app: 'other', schemaVersion: 1, records: {}, settings: { targetRatio: 30 } }],
  ['wrong version', { app: 'attendance-helper-web', schemaVersion: 2, records: {}, settings: { targetRatio: 30 } }],
  ['invalid year', { app: 'attendance-helper-web', schemaVersion: 1, records: { '2028-01-03': 'office' }, settings: { targetRatio: 30 } }],
  ['weekend record', { app: 'attendance-helper-web', schemaVersion: 1, records: { '2027-01-02': 'office' }, settings: { targetRatio: 30 } }],
  ['invalid status', { app: 'attendance-helper-web', schemaVersion: 1, records: { '2027-01-04': 'holiday' }, settings: { targetRatio: 30 } }],
  ['invalid ratio', { app: 'attendance-helper-web', schemaVersion: 1, records: {}, settings: { targetRatio: 101 } }]
];

for (const [name, value] of invalidBackups) {
  test(`rejects ${name} without throwing`, () => {
    const result = parseBackup(JSON.stringify(value));
    assert.equal(result.ok, false);
    assert.equal(typeof result.error, 'string');
  });
}
