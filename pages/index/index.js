const { SUPPORTED_YEAR, isWorkday, toDateKey } = require('../../utils/calendar');
const { createStore } = require('../../utils/storage');
const { buildMonthView, cycleStatus } = require('../../utils/month-view');
const { claimDailyReminder, getReminderText } = require('../../utils/reminder');

function localTodayKey(now) {
  return toDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

Page({
  data: {
    year: SUPPORTED_YEAR,
    month: 11,
    title: '11 月',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    cells: [],
    stats: {},
    reminderText: '',
    storageError: '',
    coverageNotice: '',
    canGoPrevious: true,
    canGoNext: true
  },

  getNow() {
    return new Date();
  },

  onLoad() {
    const now = this.getNow();
    const month = now.getFullYear() === SUPPORTED_YEAR ? now.getMonth() + 1 : 12;
    this.todayKey = localTodayKey(now);
    this.setData({
      month,
      coverageNotice: now.getFullYear() === SUPPORTED_YEAR ? '' : '试用版暂未覆盖当前年份'
    });
    this.loadAndRender();
  },

  onShow() {
    const now = this.getNow();
    this.todayKey = localTodayKey(now);
    const coverageNotice = now.getFullYear() === SUPPORTED_YEAR
      ? ''
      : '试用版暂未覆盖当前年份';
    if (coverageNotice !== this.data.coverageNotice) {
      this.setData({ coverageNotice });
    }
    this.loadAndRender();
    if (this.data.coverageNotice) return;
    if (!this.state || this.state.settings.lastReminderDate === this.todayKey) return;
    const claim = claimDailyReminder({
      lastReminderDate: this.state.settings.lastReminderDate,
      todayKey: this.todayKey
    });
    if (!claim.shouldRemind) return;
    const nextState = {
      ...this.state,
      settings: {
        ...this.state.settings,
        lastReminderDate: claim.nextReminderDate
      }
    };
    const saved = createStore().save(nextState);
    if (!saved.ok) {
      wx.showToast({ title: saved.error, icon: 'none' });
      return;
    }
    this.state = nextState;
    wx.showToast({ title: '今日出勤提醒', icon: 'none' });
  },

  loadAndRender() {
    const loaded = createStore().load();
    if (!loaded.ok) {
      this.state = null;
      this.setData({ storageError: loaded.error, cells: [], stats: {} });
      return;
    }
    this.state = loaded.state;
    this.renderMonth();
  },

  renderMonth() {
    const { month } = this.data;
    const ratio = this.state.settings.targetRatio;
    const view = buildMonthView({
      year: SUPPORTED_YEAR,
      month,
      todayKey: this.todayKey,
      records: this.state.records,
      ratio
    });
    const todayStatus = this.state.records[this.todayKey] || 'none';
    this.setData({
      title: view.title,
      cells: view.cells,
      stats: view.stats,
      reminderText: this.data.coverageNotice || getReminderText({
        isWorkday: isWorkday(this.todayKey),
        status: todayStatus,
        remainingToOffice: view.stats.remainingToOffice
      }),
      canGoPrevious: month > 1,
      canGoNext: month < 12,
      storageError: ''
    });
  },

  onDayTap(event) {
    const dateKey = event.currentTarget.dataset.date;
    if (!dateKey || !isWorkday(dateKey) || this.data.storageError) return;
    const nextState = {
      ...this.state,
      records: { ...this.state.records },
      settings: { ...this.state.settings }
    };
    const previous = nextState.records[dateKey] || 'none';
    const next = cycleStatus(previous);
    if (next === 'none') delete nextState.records[dateKey];
    else nextState.records[dateKey] = next;
    const saved = createStore().save(nextState);
    if (!saved.ok) {
      wx.showToast({ title: saved.error, icon: 'none' });
      return;
    }
    this.state = nextState;
    this.renderMonth();
  },

  previousMonth() {
    if (this.data.month <= 1) return;
    this.setData({ month: this.data.month - 1 });
    this.renderMonth();
  },

  nextMonth() {
    if (this.data.month >= 12) return;
    this.setData({ month: this.data.month + 1 });
    this.renderMonth();
  },

  openSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' });
  }
});
