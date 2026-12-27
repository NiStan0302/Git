(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceHolidays2026 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Source: 国办发明电〔2025〕7号.
  // Ordinary festivals use only their statutory dates; Spring Festival uses
  // the complete official period. Weekends are excluded by calendar.js.
  const ORDINARY_HOLIDAYS = [
    '2026-01-01',
    '2026-04-05',
    '2026-05-01',
    '2026-05-02',
    '2026-06-19',
    '2026-09-25',
    '2026-10-01',
    '2026-10-02',
    '2026-10-03'
  ];

  const SPRING_FESTIVAL_PERIOD = [
    '2026-02-15',
    '2026-02-16',
    '2026-02-17',
    '2026-02-18',
    '2026-02-19',
    '2026-02-20',
    '2026-02-21',
    '2026-02-22',
    '2026-02-23'
  ];

  return {
    YEAR: 2026,
    HOLIDAYS_2026: new Set([
      ...ORDINARY_HOLIDAYS,
      ...SPRING_FESTIVAL_PERIOD
    ])
  };
});
