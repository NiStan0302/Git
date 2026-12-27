(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./calendar'));
  } else {
    root.AttendanceCore = factory(root.AttendanceCalendar);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (calendar) {
  const { getMonthDays, getMonthMeta, isWorkday } = calendar;
  const VALID_STATUSES = new Set(['office', 'wfh', 'leave']);

  function validRatio(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
  }

  function calculateMonth({ year, month, todayKey, records = {}, ratio = 30 }) {
    if (!validRatio(ratio)) throw new RangeError('Ratio must be between 0 and 100');

    const meta = getMonthMeta(year, month);
    const days = getMonthDays(year, month);
    let leaveDays = 0;
    let officeDays = 0;
    let wfhDays = 0;

    for (const day of days) {
      if (!day.isWorkday) continue;
      const status = records[day.dateKey];
      if (!VALID_STATUSES.has(status)) continue;
      if (status === 'leave') leaveDays += 1;
      if (status === 'office') officeDays += 1;
      if (status === 'wfh') wfhDays += 1;
    }

    const adjustedWorkingDays = Math.max(0, meta.workingDays - leaveDays);
    const target = Math.ceil((adjustedWorkingDays * ratio) / 100);
    const remainingToOffice = Math.max(0, target - officeDays);
    const remainingWorkdays = days.filter((day) => (
      isWorkday(day.dateKey) &&
      day.dateKey > todayKey &&
      records[day.dateKey] !== 'leave'
    )).length;

    return {
      baseWorkingDays: meta.workingDays,
      leaveDays,
      adjustedWorkingDays,
      target,
      officeDays,
      wfhDays,
      remainingToOffice,
      remainingWorkdays
    };
  }

  return { calculateMonth, VALID_STATUSES };
});
