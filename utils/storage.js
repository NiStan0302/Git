(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./calendar'));
  } else {
    root.AttendanceStorage = factory(root.AttendanceCalendar);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (calendar) {
  const { isWorkday } = calendar;
  const STORAGE_KEY = 'attendance-helper:v1';
  const DEFAULT_STATE = {
    schemaVersion: 1,
    records: {},
    settings: { targetRatio: 30, lastReminderDate: '' }
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  function validState(value) {
    return Boolean(
      value &&
      value.schemaVersion === 1 &&
      value.records &&
      typeof value.records === 'object' &&
      !Array.isArray(value.records) &&
      value.settings &&
      typeof value.settings.targetRatio === 'number' &&
      Number.isFinite(value.settings.targetRatio) &&
      value.settings.targetRatio >= 0 &&
      value.settings.targetRatio <= 100 &&
      typeof value.settings.lastReminderDate === 'string'
    );
  }

  function validateRecords(records) {
    for (const [dateKey, status] of Object.entries(records)) {
      if (!isWorkday(dateKey)) return `${dateKey} 是非工作日`;
      if (!['office', 'wfh', 'leave'].includes(status)) {
        return `${dateKey} 的状态无效`;
      }
    }
    return '';
  }

  function getWxAdapter() {
    return {
      get: () => wx.getStorageSync(STORAGE_KEY),
      set: (value) => wx.setStorageSync(STORAGE_KEY, value)
    };
  }

  function createStore(adapter = getWxAdapter()) {
    return {
      load() {
        let raw;
        try {
          raw = adapter.get();
        } catch (error) {
          return { ok: false, error: '本地数据无法读取', state: cloneDefaults() };
        }
        if (raw === '' || raw === undefined || raw === null) {
          return { ok: true, state: cloneDefaults() };
        }
        try {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (!validState(parsed)) throw new Error('invalid state');
          const recordError = validateRecords(parsed.records);
          if (recordError) throw new Error(recordError);
          return { ok: true, state: parsed };
        } catch (error) {
          return { ok: false, error: '本地数据无法读取，请先保留现有数据', state: cloneDefaults() };
        }
      },

      save(state) {
        if (
          state &&
          state.settings &&
          (
            typeof state.settings.targetRatio !== 'number' ||
            !Number.isFinite(state.settings.targetRatio) ||
            state.settings.targetRatio < 0 ||
            state.settings.targetRatio > 100
          )
        ) {
          return { ok: false, error: '到岗比例必须在 0 到 100 之间' };
        }
        if (!validState(state)) return { ok: false, error: '数据格式无效' };
        const recordError = validateRecords(state.records);
        if (recordError) return { ok: false, error: recordError };
        try {
          adapter.set(state);
          return { ok: true };
        } catch (error) {
          return { ok: false, error: '本地数据保存失败' };
        }
      }
    };
  }

  return { DEFAULT_STATE, STORAGE_KEY, createStore };
});
