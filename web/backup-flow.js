(function initWebBackup(root) {
  const Backup = root.AttendanceBackup ||
    (typeof require === 'function' && require('../utils/backup'));

  function createDownload({ state, todayKey, now = new Date() }) {
    const backup = Backup.createBackup(state, now);
    return {
      filename: `attendance-backup-${todayKey}.json`,
      text: JSON.stringify(backup, null, 2)
    };
  }

  function applyImport({ text, confirmed }) {
    const parsed = Backup.parseBackup(text);
    if (!parsed.ok) return parsed;
    if (!confirmed) return { ok: false, error: '已取消导入', cancelled: true };
    return parsed;
  }

  const api = { createDownload, applyImport };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceWebBackup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
