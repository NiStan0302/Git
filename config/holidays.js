(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./holidays-2026'),
      require('./holidays-2027')
    );
  } else {
    root.AttendanceHolidays = factory(
      root.AttendanceHolidays2026,
      root.AttendanceHolidays2027
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (data2026, data2027) {
  return {
    HOLIDAYS_BY_YEAR: {
      2026: data2026.HOLIDAYS_2026,
      2027: data2027.HOLIDAYS_2027
    }
  };
});
