(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./calendar'));
  } else {
    root.AttendanceBackup = factory(root.AttendanceCalendar);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (calendar) {
  const APP = 'attendance-helper-web';
  const BACKUP_VERSION = 1;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function createBackup(state, now = new Date()) {
    return {
      app: APP,
      schemaVersion: BACKUP_VERSION,
      exportedAt: now.toISOString(),
      records: clone(state.records),
      settings: {
        targetRatio: state.settings.targetRatio
      }
    };
  }

  function parseBackup(text) {
    let value;
    try {
      value = JSON.parse(text);
    } catch (error) {
      return { ok: false, error: '备份不是有效的 JSON 文件' };
    }
    if (
      !value ||
      value.app !== APP ||
      value.schemaVersion !== BACKUP_VERSION ||
      typeof value.exportedAt !== 'string'
    ) {
      return { ok: false, error: '不是受支持的到岗记备份' };
    }
    if (
      !value.records ||
      typeof value.records !== 'object' ||
      Array.isArray(value.records) ||
      !value.settings ||
      typeof value.settings.targetRatio !== 'number' ||
      !Number.isFinite(value.settings.targetRatio) ||
      value.settings.targetRatio < 0 ||
      value.settings.targetRatio > 100
    ) {
      return { ok: false, error: '备份中的比例或记录结构无效' };
    }

    for (const [dateKey, status] of Object.entries(value.records)) {
      if (!calendar.parseDateKey(dateKey)) {
        return { ok: false, error: `备份日期不受支持：${dateKey}` };
      }
      if (!calendar.isWorkday(dateKey)) {
        return { ok: false, error: `备份包含非工作日记录：${dateKey}` };
      }
      if (!['office', 'wfh', 'leave'].includes(status)) {
        return { ok: false, error: `备份状态无效：${dateKey}` };
      }
    }

    return {
      ok: true,
      state: {
        schemaVersion: 1,
        records: { ...value.records },
        settings: {
          targetRatio: value.settings.targetRatio,
          lastReminderDate: ''
        }
      }
    };
  }

  return { createBackup, parseBackup };
});
