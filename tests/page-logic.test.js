const test = require('node:test');
const assert = require('node:assert/strict');

function loadIndexPage(initialStorage = '', options = {}) {
  let stored = initialStorage;
  const toasts = [];
  const navigations = [];
  let definition = null;

  global.wx = {
    getStorageSync: () => stored,
    setStorageSync: (key, value) => {
      assert.equal(key, 'attendance-helper:v1');
      if (options.failSet) throw new Error('storage unavailable');
      stored = value;
    },
    showToast: (options) => { toasts.push(options); },
    navigateTo: (options) => { navigations.push(options); }
  };
  global.Page = (pageDefinition) => { definition = pageDefinition; };

  const pagePath = require.resolve('../pages/index/index');
  delete require.cache[pagePath];
  require(pagePath);

  const page = Object.assign({}, definition);
  page.data = JSON.parse(JSON.stringify(definition.data));
  page.setData = function setData(patch) {
    this.data = Object.assign({}, this.data, patch);
  };
  page.todayKey = '2026-11-04';
  page.data.month = 11;
  page.getNow = () => new Date('2026-11-04T09:00:00+08:00');

  return {
    page,
    toasts,
    navigations,
    getStored: () => stored
  };
}

function loadSettingsPage(initialStorage = '') {
  let stored = initialStorage;
  let definition = null;
  let backCount = 0;
  let indexRefreshCount = 0;

  global.wx = {
    getStorageSync: () => stored,
    setStorageSync: (key, value) => {
      assert.equal(key, 'attendance-helper:v1');
      stored = value;
    },
    showToast: () => {},
    navigateBack: () => { backCount += 1; }
  };
  global.getCurrentPages = () => [
    { route: 'pages/index/index', loadAndRender: () => { indexRefreshCount += 1; } },
    { route: 'pages/settings/settings' }
  ];
  global.Page = (pageDefinition) => { definition = pageDefinition; };

  const pagePath = require.resolve('../pages/settings/settings');
  delete require.cache[pagePath];
  require(pagePath);

  const page = Object.assign({}, definition);
  page.data = JSON.parse(JSON.stringify(definition.data));
  page.setData = function setData(patch) {
    this.data = Object.assign({}, this.data, patch);
  };

  return {
    page,
    getStored: () => stored,
    getBackCount: () => backCount,
    getIndexRefreshCount: () => indexRefreshCount
  };
}

test('the page cycles a workday through all states and persists each change', () => {
  const { page, getStored } = loadIndexPage();
  page.loadAndRender();
  const event = { currentTarget: { dataset: { date: '2026-11-05' } } };
  const expected = ['office', 'wfh', 'leave', undefined];

  for (const status of expected) {
    page.onDayTap(event);
    assert.equal(page.state.records['2026-11-05'], status);
    const stored = getStored();
    assert.equal(typeof stored, 'object', `stored value was ${JSON.stringify(stored)}`);
    assert.equal(stored.records['2026-11-05'], status);
  }
});

test('leaving today recalculates the target but does not change remaining workdays', () => {
  const { page } = loadIndexPage();
  page.loadAndRender();
  const before = page.data.stats.remainingWorkdays;
  const event = { currentTarget: { dataset: { date: '2026-11-04' } } };

  page.onDayTap(event);
  page.onDayTap(event);
  page.onDayTap(event);

  assert.equal(page.data.stats.target, 6);
  assert.equal(page.data.stats.remainingWorkdays, before);
});

test('the first foreground visit on a day shows one reminder', () => {
  const { page, toasts, getStored } = loadIndexPage();

  page.onShow();
  page.onShow();

  assert.equal(toasts.length, 1);
  assert.equal(getStored().settings.lastReminderDate, '2026-11-04');
});

test('a reminder persistence failure shows an error instead of claiming success', () => {
  const { page, toasts } = loadIndexPage('', { failSet: true });

  page.onShow();

  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].title, '本地数据保存失败');
  assert.notEqual(page.state.settings.lastReminderDate, '2026-11-04');
});

test('returning to the foreground refreshes today after the date changes', () => {
  const { page } = loadIndexPage();
  page.getNow = () => new Date('2026-11-05T09:00:00+08:00');

  page.onShow();

  assert.equal(page.todayKey, '2026-11-05');
});

test('outside 2026 the page shows the coverage notice', () => {
  const { page, toasts } = loadIndexPage();
  page.getNow = () => new Date('2027-01-02T09:00:00+08:00');

  page.onShow();

  assert.equal(page.data.coverageNotice, '试用版暂未覆盖当前年份');
  assert.equal(page.data.reminderText, '试用版暂未覆盖当前年份');
  assert.equal(toasts.length, 0);
});

test('month buttons stay inside the 2026 range', () => {
  const { page } = loadIndexPage();
  page.loadAndRender();

  page.setData({ month: 1 });
  page.previousMonth();
  assert.equal(page.data.month, 1);

  page.setData({ month: 12 });
  page.nextMonth();
  assert.equal(page.data.month, 12);
});

test('saving a valid ratio persists it, refreshes the month page, and goes back', () => {
  const { page, getStored, getBackCount, getIndexRefreshCount } = loadSettingsPage();
  page.onLoad();
  page.onRatioInput({ detail: { value: '30.5' } });
  page.saveRatio();

  assert.equal(getStored().settings.targetRatio, 30.5);
  assert.equal(getBackCount(), 1);
  assert.equal(getIndexRefreshCount(), 1);
});

test('invalid ratio input stays on settings without overwriting saved data', () => {
  const { page, getStored, getBackCount } = loadSettingsPage();
  page.onLoad();
  page.onRatioInput({ detail: { value: '101' } });
  page.saveRatio();

  assert.match(page.data.error, /0 到 100/);
  assert.equal(getStored(), '');
  assert.equal(getBackCount(), 0);
});
