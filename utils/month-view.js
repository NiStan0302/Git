(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./attendance'),
      require('./calendar')
    );
  } else {
    root.AttendanceMonthView = factory(
      root.AttendanceCore,
      root.AttendanceCalendar
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (attendance, calendar) {
  const { calculateMonth } = attendance;
  const { getMonthDays, getMonthMeta } = calendar;
  const LABELS = { none: '', office: '到岗', wfh: 'WFH', leave: '请假' };
  const NEXT = { none: 'office', office: 'wfh', wfh: 'leave', leave: 'none' };

  function cycleStatus(status) {
    return NEXT[status] || 'office';
  }

  function buildMonthView({ year, month, todayKey, records = {}, ratio = 30 }) {
    const meta = getMonthMeta(year, month);
    const calculated = calculateMonth({ year, month, todayKey, records, ratio });
    const progressPercent = calculated.target === 0
      ? 100
      : Math.min(100, (calculated.officeDays / calculated.target) * 100);
    const stats = { ...calculated, progressPercent };
    const cells = Array.from(
      { length: meta.firstWeekday },
      (_, index) => ({ kind: 'empty', key: `empty-start-${index}` })
    );

    for (const day of getMonthDays(year, month)) {
      const status = records[day.dateKey] || 'none';
      cells.push({
        ...day,
        key: day.dateKey,
        kind: 'day',
        status,
        statusLabel: LABELS[status],
        isToday: day.dateKey === todayKey
      });
    }

    while (cells.length % 7 !== 0) {
      cells.push({ kind: 'empty', key: `empty-end-${cells.length}` });
    }
    return { cells, stats, title: `${month} 月` };
  }

  return { buildMonthView, cycleStatus };
});
