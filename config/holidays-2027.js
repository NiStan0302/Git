(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceHolidays2027 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Source: 国办发明电〔2026〕10号.
  const ORDINARY_HOLIDAYS = [
    '2027-01-01',
    '2027-04-05',
    '2027-05-01',
    '2027-05-02',
    '2027-06-09',
    '2027-09-15',
    '2027-10-01',
    '2027-10-02',
    '2027-10-03'
  ];

  const SPRING_FESTIVAL_PERIOD = [
    '2027-02-05',
    '2027-02-06',
    '2027-02-07',
    '2027-02-08',
    '2027-02-09',
    '2027-02-10',
    '2027-02-11',
    '2027-02-12',
    '2027-02-13'
  ];

  return {
    YEAR: 2027,
    HOLIDAYS_2027: new Set([
      ...ORDINARY_HOLIDAYS,
      ...SPRING_FESTIVAL_PERIOD
    ])
  };
});
