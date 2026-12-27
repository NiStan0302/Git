(function initAttendanceApp() {
  const Calendar = globalThis.AttendanceCalendar;
  const MonthView = globalThis.AttendanceMonthView;
  const Storage = globalThis.AttendanceStorage;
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
    toast: document.querySelector('#toast')
  };

  let loaded;
  let selected;
  let todayKey;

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
    elements.reminder.textContent = `${view.stats.baseWorkingDays} 个本月工作日，点击日期循环记录`;
    document.querySelector('#remaining-office').textContent =
      String(view.stats.remainingToOffice);
    document.querySelector('#hero-caption').textContent =
      `该月目标 ${view.stats.target} 天 · 已记录到岗 ${view.stats.officeDays} 天`;
    document.querySelector('#office-progress').value = view.stats.progressPercent;
    document.querySelector('#wfh-days').textContent = String(view.stats.wfhDays);
    document.querySelector('#leave-days').textContent = String(view.stats.leaveDays);
    document.querySelector('#base-workdays').textContent =
      String(view.stats.baseWorkingDays);
    document.querySelector('#remaining-workdays').textContent =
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
    selected = initial.selected;

    elements.grid.addEventListener('click', tick);
    elements.previous.addEventListener('click', () => changeMonth(-1));
    elements.next.addEventListener('click', () => changeMonth(1));
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }
})();
