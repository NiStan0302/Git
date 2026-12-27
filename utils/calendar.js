(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../config/holidays'));
  } else {
    root.AttendanceCalendar = factory(root.AttendanceHolidays);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (holidayConfig) {
  const SUPPORTED_YEARS = Object.keys(holidayConfig.HOLIDAYS_BY_YEAR)
    .map(Number)
    .sort((a, b) => a - b);
  const SUPPORTED_YEAR = 2026;

  function holidaySet(year) {
    return holidayConfig.HOLIDAYS_BY_YEAR[year] || null;
  }

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function toDateKey(year, month, day) {
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  function parseDateKey(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey));
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!holidaySet(year) || month < 1 || month > 12 || day < 1) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) return null;
    return { year, month, day };
  }

  function assertSupportedMonth(year, month) {
    if (!holidaySet(year)) {
      throw new RangeError('Supported years are 2026 and 2027');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new RangeError('Month must be an integer from 1 to 12');
    }
  }

  function getWeekday(year, month, day) {
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  }

  function isHoliday(dateKey) {
    const parsed = parseDateKey(dateKey);
    return Boolean(parsed && holidaySet(parsed.year).has(dateKey));
  }

  function isWeekend(dateKey) {
    const parsed = parseDateKey(dateKey);
    if (!parsed) return false;
    const weekday = getWeekday(parsed.year, parsed.month, parsed.day);
    return weekday === 0 || weekday === 6;
  }

  function isWorkday(dateKey) {
    return Boolean(parseDateKey(dateKey)) && !isWeekend(dateKey) && !isHoliday(dateKey);
  }

  function getMonthMeta(year, month) {
    assertSupportedMonth(year, month);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    let workingDays = 0;
    for (let day = 1; day <= daysInMonth; day += 1) {
      if (isWorkday(toDateKey(year, month, day))) workingDays += 1;
    }
    return {
      year,
      month,
      firstWeekday: getWeekday(year, month, 1),
      daysInMonth,
      workingDays
    };
  }

  function getMonthDays(year, month) {
    const meta = getMonthMeta(year, month);
    return Array.from({ length: meta.daysInMonth }, (_, index) => {
      const day = index + 1;
      const dateKey = toDateKey(year, month, day);
      const weekday = getWeekday(year, month, day);
      return {
        dateKey,
        day,
        weekday,
        isWeekend: weekday === 0 || weekday === 6,
        isHoliday: isHoliday(dateKey),
        isWorkday: isWorkday(dateKey)
      };
    });
  }

  return {
    SUPPORTED_YEAR,
    SUPPORTED_YEARS,
    toDateKey,
    parseDateKey,
    isHoliday,
    isWeekend,
    isWorkday,
    getMonthMeta,
    getMonthDays
  };
});
