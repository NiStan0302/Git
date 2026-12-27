(function initAttendanceApp() {
  const Calendar = globalThis.AttendanceCalendar;
  const Core = globalThis.AttendanceCore;
  const MonthView = globalThis.AttendanceMonthView;
  const Reminder = globalThis.AttendanceReminder;
  const Settings = globalThis.AttendanceSettings;
  const Storage = globalThis.AttendanceStorage;
  const Backup = globalThis.AttendanceBackup;
  const WebBackup = globalThis.AttendanceWebBackup;
  const WebModel = globalThis.AttendanceWebModel;
  const WebStorage = globalThis.AttendanceWebStorage;

  const store = Storage.createStore(
    WebStorage.createBrowserAdapter(window.localStorage)
  );
  const elements = {
    reminder: document.querySelector('#reminder'),
    grid: document.querySelector('#calendar-grid'),
    weekdays: document.querySelector('#weekday-row'),
    title: document.querySelector('#month-title'),
    year: document.querySelector('#year-label'),
    previous: document.querySelector('#previous-month'),
    next: document.querySelector('#next-month'),
    remainingOffice: document.querySelector('#remaining-office'),
    heroCaption: document.querySelector('#hero-caption'),
    progress: document.querySelector('#office-progress'),
    wfhDays: document.querySelector('#wfh-days'),
    leaveDays: document.querySelector('#leave-days'),
    baseWorkdays: document.querySelector('#base-workdays'),
    remainingWorkdays: document.querySelector('#remaining-workdays'),
    toast: document.querySelector('#toast'),
    settingsOpen: document.querySelector('#settings-open'),
    settingsPanel: document.querySelector('#settings-panel'),
    settingsBackdrop: document.querySelector('#settings-backdrop'),
    settingsClose: document.querySelector('#settings-close'),
    ratioInput: document.querySelector('#ratio-input'),
    ratioError: document.querySelector('#ratio-error'),
    ratioSave: document.querySelector('#ratio-save'),
    ratioReset: document.querySelector('#ratio-reset'),
    exportBackup: document.querySelector('#export-backup'),
    importBackup: document.querySelector('#import-backup')
  };

  let loaded;
  let selected;
  let todayKey;
  let coverageNotice = '';

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      elements.toast.hidden = true;
    }, 2400);
  }

  function persist(nextState) {
    const saved = store.save(nextState);
    if (!saved.ok) {
      showToast(saved.error);
      return false;
    }
    loaded = { ok: true, state: nextState };
    return true;
  }

  function getReminderText() {
    if (coverageNotice) return coverageNotice;
    if (!loaded.ok) return loaded.error;

    const today = Calendar.parseDateKey(todayKey);
    const year = today ? today.year : selected.year;
    const month = today ? today.month : selected.month;
    const stats = Core.calculateMonth({
      year,
      month,
      todayKey,
      records: loaded.state.records,
      ratio: loaded.state.settings.targetRatio
    });
    return Reminder.getReminderText({
      isWorkday: Calendar.isWorkday(todayKey),
      status: loaded.state.records[todayKey] || 'none',
      remainingToOffice: stats.remainingToOffice
    });
  }

  function createDayCell(cell) {
    const element = document.createElement(cell.kind === 'empty' ? 'div' : 'button');
    element.className = cell.kind === 'empty'
      ? 'empty-cell'
      : `day-cell ${cell.isWorkday ? '' : 'rest'} ${cell.isToday ? 'today' : ''} ${cell.status}`;
    if (cell.kind === 'empty') return element;

    element.type = 'button';
    element.dataset.date = cell.dateKey;
    element.disabled = !cell.isWorkday;
    element.setAttribute(
      'aria-label',
      `${cell.dateKey} ${cell.isWorkday ? (cell.statusLabel || '未记录') : '休息'}`
    );

    const date = document.createElement('span');
    date.className = 'date';
    date.textContent = String(cell.day);
    const status = document.createElement('span');
    status.className = 'status';
    status.textContent = cell.isWorkday ? cell.statusLabel : '休';
    element.append(date, status);
    return element;
  }

  function render() {
    if (!loaded.ok) {
      elements.reminder.textContent = loaded.error;
      elements.grid.replaceChildren();
      return;
    }

    const view = MonthView.buildMonthView({
      year: selected.year,
      month: selected.month,
      todayKey,
      records: loaded.state.records,
      ratio: loaded.state.settings.targetRatio
    });

    elements.title.textContent = `${selected.month} 月`;
    elements.year.textContent = String(selected.year);
    elements.reminder.textContent = getReminderText();
    elements.remainingOffice.textContent = String(view.stats.remainingToOffice);
    elements.heroCaption.textContent =
      `该月目标 ${view.stats.target} 天 · 已记录到岗 ${view.stats.officeDays} 天`;
    elements.progress.value = view.stats.progressPercent;
    elements.wfhDays.textContent = String(view.stats.wfhDays);
    elements.leaveDays.textContent = String(view.stats.leaveDays);
    elements.baseWorkdays.textContent = String(view.stats.baseWorkingDays);
    elements.remainingWorkdays.textContent =
      String(view.stats.remainingWorkdays);

    elements.grid.replaceChildren();
    for (const cell of view.cells) {
      elements.grid.append(createDayCell(cell));
    }
  }

  function tick(event) {
    const button = event.target.closest('[data-date]');
    if (!button || button.disabled || !loaded.ok) return;

    const dateKey = button.dataset.date;
    const nextState = cloneState(loaded.state);
    const next = MonthView.cycleStatus(nextState.records[dateKey] || 'none');
    if (next === 'none') delete nextState.records[dateKey];
    else nextState.records[dateKey] = next;

    if (persist(nextState)) render();
  }

  function changeMonth(delta) {
    selected = WebModel.moveMonth(selected, delta);
    render();
  }

  function openSettings() {
    elements.settingsPanel.hidden = false;
    elements.settingsBackdrop.hidden = false;
    elements.ratioError.textContent = '';
    elements.ratioInput.value = loaded.ok
      ? String(loaded.state.settings.targetRatio)
      : '';
    elements.ratioInput.focus();
  }

  function closeSettings() {
    elements.settingsPanel.hidden = true;
    elements.settingsBackdrop.hidden = true;
  }

  function saveRatio() {
    if (!loaded.ok) {
      showToast(loaded.error);
      return;
    }
    const parsed = Settings.parseRatio(elements.ratioInput.value);
    if (!parsed.ok) {
      elements.ratioError.textContent = parsed.error;
      return;
    }

    const nextState = cloneState(loaded.state);
    nextState.settings.targetRatio = parsed.value;
    if (!persist(nextState)) return;
    elements.ratioError.textContent = '';
    closeSettings();
    render();
    showToast('到岗比例已保存');
  }

  function exportBackup() {
    if (!loaded.ok) return;
    const download = WebBackup.createDownload({
      state: loaded.state,
      todayKey
    });
    const blob = new Blob([download.text], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = download.filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    showToast('备份已导出');
  }

  async function importBackup(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    if (!file) return;

    let text;
    try {
      text = await file.text();
    } catch (error) {
      input.value = '';
      showToast('无法读取备份文件');
      return;
    }

    const checked = Backup.parseBackup(text);
    if (!checked.ok) {
      input.value = '';
      showToast(checked.error);
      return;
    }
    if (!window.confirm('导入将覆盖当前全部记录，是否继续？')) {
      input.value = '';
      showToast('已取消导入');
      return;
    }

    const applied = WebBackup.applyImport({ text, confirmed: true });
    input.value = '';
    if (!applied.ok) {
      showToast(applied.error);
      return;
    }
    if (!persist(applied.state)) return;
    closeSettings();
    render();
    showToast('导入成功');
  }

  function refreshDateAndReminder({ claim = true } = {}) {
    if (!loaded.ok) {
      render();
      return;
    }
    const current = WebModel.createInitialView({
      now: new Date(),
      state: loaded.state
    });
    todayKey = current.todayKey;
    coverageNotice = current.coverageNotice;
    render();

    if (!claim || coverageNotice) return;
    const reminder = Reminder.claimDailyReminder({
      lastReminderDate: loaded.state.settings.lastReminderDate,
      todayKey
    });
    if (!reminder.shouldRemind) return;

    const nextState = cloneState(loaded.state);
    nextState.settings.lastReminderDate = reminder.nextReminderDate;
    if (persist(nextState)) {
      showToast('今日出勤提醒');
    }
  }

  function initialize() {
    for (const label of ['日', '一', '二', '三', '四', '五', '六']) {
      const item = document.createElement('span');
      item.textContent = label;
      elements.weekdays.append(item);
    }

    loaded = store.load();
    const initial = WebModel.createInitialView({
      now: new Date(),
      state: loaded.state
    });
    todayKey = initial.todayKey;
    coverageNotice = initial.coverageNotice;
    selected = initial.selected;

    elements.grid.addEventListener('click', tick);
    elements.previous.addEventListener('click', () => changeMonth(-1));
    elements.next.addEventListener('click', () => changeMonth(1));
    elements.settingsOpen.addEventListener('click', openSettings);
    elements.settingsClose.addEventListener('click', closeSettings);
    elements.settingsBackdrop.addEventListener('click', closeSettings);
    elements.ratioSave.addEventListener('click', saveRatio);
    elements.ratioReset.addEventListener('click', () => {
      elements.ratioInput.value = '30';
      elements.ratioError.textContent = '';
    });
    elements.exportBackup.addEventListener('click', exportBackup);
    elements.importBackup.addEventListener('change', importBackup);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeSettings();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshDateAndReminder();
    });

    refreshDateAndReminder();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }
})();
