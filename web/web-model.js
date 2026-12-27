(function initWebModel(root) {
  function localDateKey(now) {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function createInitialView({ now }) {
    const year = now.getFullYear();
    const supported = year === 2026 || year === 2027;
    return {
      todayKey: localDateKey(now),
      selected: {
        year: supported ? year : 2027,
        month: supported ? now.getMonth() + 1 : 12
      },
      coverageNotice: supported
        ? ''
        : '网页版暂未覆盖 2026–2027 年之外的日期'
    };
  }

  function moveMonth(selected, delta) {
    const absolute = selected.year * 12 + (selected.month - 1) + delta;
    const minimum = 2026 * 12;
    const maximum = 2027 * 12 + 11;
    const bounded = Math.min(maximum, Math.max(minimum, absolute));
    return {
      year: Math.floor(bounded / 12),
      month: (bounded % 12) + 1
    };
  }

  const api = { createInitialView, moveMonth, localDateKey };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceWebModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
