(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceReminder = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const LABELS = {
    office: '去公司',
    wfh: 'WFH',
    leave: '请假'
  };

  function getReminderText({ isWorkday, status, remainingToOffice }) {
    if (!isWorkday) return '今天休息，无需记录';
    if (!LABELS[status]) return '今日提醒：请记录今天的工作地点';
    return `今天已记录为 ${LABELS[status]}，还需到岗 ${remainingToOffice} 天`;
  }

  function claimDailyReminder({ lastReminderDate, todayKey }) {
    const shouldRemind = lastReminderDate !== todayKey;
    return {
      shouldRemind,
      nextReminderDate: shouldRemind ? todayKey : lastReminderDate
    };
  }

  return { claimDailyReminder, getReminderText };
});
