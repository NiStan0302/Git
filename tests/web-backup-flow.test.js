const test = require('node:test');
const assert = require('node:assert/strict');
const { createDownload, applyImport } = require('../web/backup-flow');

const state = {
  schemaVersion: 1,
  records: { '2027-02-15': 'office' },
  settings: { targetRatio: 35.5, lastReminderDate: '2027-02-15' }
};

test('export then import preserves only raw state', () => {
  const download = createDownload({
    state,
    todayKey: '2027-02-15',
    now: new Date('2027-02-15T08:00:00.000Z')
  });
  const imported = applyImport({ text: download.text, confirmed: true });
  assert.equal(download.filename, 'attendance-backup-2027-02-15.json');
  assert.equal(imported.ok, true);
  assert.deepEqual(imported.state.records, state.records);
  assert.equal(imported.state.settings.targetRatio, 35.5);
  assert.equal(imported.state.settings.lastReminderDate, '');
});

test('cancelled import never returns replacement state', () => {
  const download = createDownload({
    state,
    todayKey: '2027-02-15',
    now: new Date('2027-02-15T08:00:00.000Z')
  });
  assert.deepEqual(
    applyImport({ text: download.text, confirmed: false }),
    { ok: false, error: '已取消导入', cancelled: true }
  );
});
