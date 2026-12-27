# 到岗记 Web PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将“到岗记”发布为覆盖 2026–2027 年、仅本地保存数据的可安装 Web PWA。

**Architecture:** 使用无需运行时依赖的 HTML、CSS 和 JavaScript。现有纯计算模块改为同时支持 CommonJS 与浏览器全局对象的共享模块；网页通过浏览器本地存储适配器调用同一套逻辑。GitHub Actions 生成并发布仅包含网站文件的静态产物。

**Tech Stack:** HTML、CSS、原生浏览器 JavaScript、`localStorage`、Web App Manifest、Service Worker、Node.js `node:test`、GitHub Actions、GitHub Pages。

**Spec:** `docs/superpowers/specs/2026-11-09-wfh-attendance-web-pwa-design.md`

## Global Constraints

- 产品覆盖 2026-01-01 至 2027-12-31；其他年份不参与计算。
- 公开地址是 `https://nistan0302.github.io/Git/`，不得写死根域名路径。
- 不增加账号、网络请求、数据库、云同步、第三方 CDN、广告、统计、付费或通知权限。
- 所有记录只保存在当前浏览器的本地存储。
- 周六、周日永远不是工作日；周末补班和主动到岗不计入完成天数。
- 普通中国法定节假日只休法定当天；春节使用完整官方假期，但周末仍排除。
- 状态固定为 `office`、`wfh`、`leave`，点击循环为 `none -> office -> wfh -> leave -> none`。
- 到岗比例默认 30，允许 0–100、最多一位小数；目标为 `Math.ceil(max(0, 本月工作日 - 本月请假) * ratio / 100)`。
- 剩余工作日从明天起算，并只扣除未来的整天请假。
- 历史、当前和未来日期均可修改；未来状态立即参与统计。
- 网页和小程序必须使用同一份日期、节假日、到岗目标、剩余工作日和备份校验逻辑。
- 不把计算后的目标、WFH、请假或剩余天数写入持久化数据。
- Service Worker 不得在用户不知情时强制刷新或清空数据。
- 发布产物不得包含 `pages/`、`tests/`、`docs/`、`.superpowers/`、小程序入口文件或本地私有配置。
- 每个任务先写失败测试，再写最小实现，测试通过后提交。

## File map

- `config/holidays-2026.js`：2026 官方节假日数据，增加浏览器导出。
- `config/holidays-2027.js`：2027 官方节假日数据，增加浏览器导出。
- `config/holidays.js`：按年份提供节假日集合。
- `utils/calendar.js`：多年度日期、工作日和月历计算，支持双运行时。
- `utils/attendance.js`：到岗目标和剩余统计，支持双运行时。
- `utils/storage.js`：本地数据校验与读写，支持双运行时。
- `utils/settings.js`：到岗比例解析，支持双运行时。
- `utils/reminder.js`：每日提醒文案与日期判断，支持双运行时。
- `utils/month-view.js`：月历展示模型，支持双运行时。
- `utils/backup.js`：备份创建、解析和导入前验证。
- `web/storage-adapter.js`：浏览器 `localStorage` 适配器。
- `web/web-model.js`：初始月份、跨年切换和本地日期等浏览器中立逻辑。
- `web/backup-flow.js`：备份下载内容与导入决策的纯逻辑。
- `index.html`：网站入口和语义化页面结构。
- `web/styles.css`：响应式页面样式。
- `web/app.js`：月份、状态、设置、备份、提醒和 PWA 更新。
- `web/pwa.js`：Service Worker 注册和新版本提示。
- `web/icons/attendance.svg`：应用图标。
- `web/manifest.webmanifest`：PWA 清单。
- `service-worker.js`：静态资源离线缓存和更新。
- `scripts/build-web.js`：零依赖网站发布构建脚本。
- `scripts/serve-web.js`：零依赖本地预览服务器。
- `.github/workflows/deploy-pages.yml`：GitHub Pages 自动发布。
- `tests/*.test.js`：共享逻辑、浏览器适配、备份和构建测试。
- `README.md`：本地运行、测试、备份和发布说明。

## Collaboration

- WorkBuddy owns Tasks 1–2: official holiday data, browser-compatible shared logic, and backup/storage adapters.
- The primary agent owns Tasks 3–6: web UI, PWA, build, and deployment.
- Each task is reviewed by the other agent before a dependent task starts.
- Do not modify the same files from two agents in parallel.

---

### Task 1: 2027 节假日与双年度共享日历

**Files:**

- Modify: `config/holidays-2026.js`
- Create: `config/holidays-2027.js`
- Create: `config/holidays.js`
- Modify: `utils/calendar.js`
- Modify: `tests/calendar.test.js`

**Interfaces:**

- Consumes: `node:test`, `node:assert/strict`, Node `fs` and `vm`.
- Produces:
  - `HOLIDAYS_BY_YEAR: Record<'2026'|'2027', Set<string>>`
  - `SUPPORTED_YEARS: number[]`
  - `SUPPORTED_YEAR: 2026` for existing mini-program imports.
  - Existing `toDateKey`, `parseDateKey`, `isHoliday`, `isWeekend`, `isWorkday`, `getMonthMeta`, `getMonthDays` now support 2026 and 2027.
- Browser globals:
  - `globalThis.AttendanceHolidays2026`
  - `globalThis.AttendanceHolidays2027`
  - `globalThis.AttendanceHolidays`
  - `globalThis.AttendanceCalendar`

- [ ] **Step 1: Extend the calendar tests before changing production code**

Update `tests/calendar.test.js` so 2027 is supported and 2028 is rejected:

```js
test('all twelve monthly workday totals cover both supported years', () => {
  const expected2026 = [21, 14, 22, 22, 20, 21, 23, 21, 21, 20, 21, 23];
  const expected2027 = [20, 14, 23, 21, 21, 21, 22, 22, 21, 20, 22, 23];
  const totals = (year) => Array.from(
    { length: 12 },
    (_, index) => getMonthMeta(year, index + 1).workingDays
  );
  assert.deepEqual(totals(2026), expected2026);
  assert.deepEqual(totals(2027), expected2027);
});

test('2027 Spring Festival follows the full official period', () => {
  for (const dateKey of [
    '2027-02-05',
    '2027-02-08',
    '2027-02-09',
    '2027-02-10',
    '2027-02-11',
    '2027-02-12'
  ]) {
    assert.equal(isWorkday(dateKey), false);
  }
  assert.equal(isWorkday('2027-02-15'), true);
  assert.equal(isWorkday('2027-01-31'), false);
  assert.equal(isWorkday('2027-02-14'), false);
});

test('2027 ordinary holidays remove only their statutory dates', () => {
  assert.equal(isWorkday('2027-04-05'), false);
  assert.equal(isWorkday('2027-04-06'), true);
  assert.equal(isWorkday('2027-06-09'), false);
  assert.equal(isWorkday('2027-09-15'), false);
  assert.equal(isWorkday('2027-10-01'), false);
  assert.equal(isWorkday('2027-10-04'), true);
});

test('rejects years outside 2026 and 2027', () => {
  assert.throws(() => getMonthMeta(2025, 1), /2026|2027/);
  assert.throws(() => getMonthMeta(2028, 1), /2026|2027/);
});
```

Add a browser-runtime test to the same file:

```js
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const vm = require('node:vm');

test('calendar modules expose browser globals without CommonJS', () => {
  const context = {};
  context.globalThis = context;
  for (const file of [
    'config/holidays-2026.js',
    'config/holidays-2027.js',
    'config/holidays.js',
    'utils/calendar.js'
  ]) {
    vm.runInNewContext(
      fs.readFileSync(path.join(__dirname, '..', file), 'utf8'),
      context
    );
  }
  assert.equal(context.AttendanceCalendar.isWorkday('2027-02-15'), true);
  assert.deepEqual(
    Array.from(context.AttendanceCalendar.SUPPORTED_YEARS),
    [2026, 2027]
  );
});
```

- [ ] **Step 2: Run the focused tests and verify failure**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/calendar.test.js
```

Expected: FAIL because 2027 is unsupported and browser globals do not exist.

- [ ] **Step 3: Add browser-compatible 2026 and 2027 holiday modules**

Change both holiday files to the same UMD pattern. For 2026:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceHolidays2026 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const ORDINARY_HOLIDAYS = [
    '2026-01-01',
    '2026-04-05',
    '2026-05-01',
    '2026-05-02',
    '2026-06-19',
    '2026-09-25',
    '2026-10-01',
    '2026-10-02',
    '2026-10-03'
  ];

  const SPRING_FESTIVAL_PERIOD = [
    '2026-02-15',
    '2026-02-16',
    '2026-02-17',
    '2026-02-18',
    '2026-02-19',
    '2026-02-20',
    '2026-02-21',
    '2026-02-22',
    '2026-02-23'
  ];

  const HOLIDAYS_2026 = new Set([
    ...ORDINARY_HOLIDAYS,
    ...SPRING_FESTIVAL_PERIOD
  ]);

  return { YEAR: 2026, HOLIDAYS_2026 };
});
```

Create `config/holidays-2027.js` with the same shape:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceHolidays2027 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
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

  const HOLIDAYS_2027 = new Set([
    ...ORDINARY_HOLIDAYS,
    ...SPRING_FESTIVAL_PERIOD
  ]);

  return { YEAR: 2027, HOLIDAYS_2027 };
});
```

Create `config/holidays.js`:

```js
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
```

- [ ] **Step 4: Convert calendar to a dual-runtime module**

Wrap the existing implementation with:

```js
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

  function isHoliday(dateKey) {
    const parsed = parseDateKey(dateKey);
    return Boolean(parsed && holidaySet(parsed.year).has(dateKey));
  }

  function assertSupportedMonth(year, month) {
    if (!holidaySet(year)) {
      throw new RangeError('Supported years are 2026 and 2027');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new RangeError('Month must be an integer from 1 to 12');
    }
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
```

Use the module's existing `toDateKey`, `isWeekend`, `isWorkday`, `getMonthMeta`, and `getMonthDays` implementations inside the factory; only replace the year/holiday lookup and export wrapper.

- [ ] **Step 5: Run calendar and existing compatibility tests**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/calendar.test.js tests/attendance.test.js tests/month-view.test.js
```

Expected: PASS. Validation task 1 result: `tests/calendar.test.js` has 10 tests; the selected suite has 21 tests overall.

- [ ] **Step 6: Commit**

```powershell
git add config/holidays-2026.js config/holidays-2027.js config/holidays.js utils/calendar.js tests/calendar.test.js
git commit -m "feat: support 2026 and 2027 workdays"
```

---

### Task 2: 浏览器共享模块、备份与本地存储适配器

**Files:**

- Modify: `utils/attendance.js`
- Modify: `utils/storage.js`
- Modify: `utils/settings.js`
- Modify: `utils/reminder.js`
- Modify: `utils/month-view.js`
- Create: `utils/backup.js`
- Create: `web/storage-adapter.js`
- Create: `tests/browser-core.test.js`
- Create: `tests/backup.test.js`
- Create: `tests/web-storage-adapter.test.js`

**Interfaces:**

- Produces browser globals:
  - `AttendanceCore.calculateMonth`
  - `AttendanceStorage.createStore`
  - `AttendanceSettings.parseRatio`
  - `AttendanceReminder.claimDailyReminder`
  - `AttendanceReminder.getReminderText`
  - `AttendanceMonthView.buildMonthView`
  - `AttendanceMonthView.cycleStatus`
  - `AttendanceBackup.createBackup`
  - `AttendanceBackup.parseBackup`
  - `AttendanceWebStorage.createBrowserAdapter`
- Backup signatures:
  - `createBackup(state, now = new Date()): BackupObject`
  - `parseBackup(text): {ok:true, state:StoredState}|{ok:false,error:string}`
  - `createBrowserAdapter(storage = window.localStorage, key = 'attendance-helper:v1'): {get,set}`

- [ ] **Step 1: Write failing browser-core tests**

Create `tests/browser-core.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function browserContext() {
  const context = {
    console,
    Set,
    Object,
    Array,
    Date,
    Math,
    JSON,
    Number,
    String,
    RegExp
  };
  context.globalThis = context;
  for (const file of [
    'config/holidays-2026.js',
    'config/holidays-2027.js',
    'config/holidays.js',
    'utils/calendar.js',
    'utils/attendance.js',
    'utils/settings.js',
    'utils/reminder.js',
    'utils/month-view.js',
    'utils/storage.js'
  ]) {
    vm.runInNewContext(
      fs.readFileSync(path.join(__dirname, '..', file), 'utf8'),
      context
    );
  }
  return context;
}

test('browser globals calculate the existing November example', () => {
  const context = browserContext();
  const stats = context.AttendanceCore.calculateMonth({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records: {
      '2026-11-02': 'office',
      '2026-11-03': 'wfh',
      '2026-11-04': 'leave',
      '2026-11-05': 'leave'
    },
    ratio: 30
  });
  assert.equal(stats.target, 6);
  assert.equal(stats.remainingWorkdays, 17);
});

test('browser view model generates calendar cells', () => {
  const context = browserContext();
  const view = context.AttendanceMonthView.buildMonthView({
    year: 2027,
    month: 2,
    todayKey: '2027-02-01',
    records: {},
    ratio: 30
  });
  assert.equal(view.stats.baseWorkingDays, 14);
  assert.equal(view.cells.some((cell) => cell.dateKey === '2027-02-05'), true);
});
```

Create `tests/backup.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBackup, parseBackup } = require('../utils/backup');

const state = {
  schemaVersion: 1,
  records: {
    '2026-11-02': 'office',
    '2027-01-04': 'wfh'
  },
  settings: { targetRatio: 30, lastReminderDate: '2026-11-02' }
};

test('backup excludes derived data and reminder date', () => {
  const backup = createBackup(state, new Date('2026-11-09T08:00:00.000Z'));
  assert.equal(backup.app, 'attendance-helper-web');
  assert.equal(backup.schemaVersion, 1);
  assert.deepEqual(backup.records, state.records);
  assert.equal(backup.settings.targetRatio, 30);
  assert.equal('lastReminderDate' in backup.settings, false);
});

test('valid backup restores records and clears the reminder date', () => {
  const backup = createBackup(state);
  const result = parseBackup(JSON.stringify(backup));
  assert.equal(result.ok, true);
  assert.deepEqual(result.state.records, state.records);
  assert.equal(result.state.settings.lastReminderDate, '');
});

test.each([
  ['wrong app', { app: 'other', schemaVersion: 1, records: {}, settings: { targetRatio: 30 } }],
  ['wrong version', { app: 'attendance-helper-web', schemaVersion: 2, records: {}, settings: { targetRatio: 30 } }],
  ['invalid year', { app: 'attendance-helper-web', schemaVersion: 1, records: { '2028-01-03': 'office' }, settings: { targetRatio: 30 } }],
  ['weekend record', { app: 'attendance-helper-web', schemaVersion: 1, records: { '2027-01-02': 'office' }, settings: { targetRatio: 30 } }],
  ['invalid status', { app: 'attendance-helper-web', schemaVersion: 1, records: { '2027-01-04': 'holiday' }, settings: { targetRatio: 30 } }],
  ['invalid ratio', { app: 'attendance-helper-web', schemaVersion: 1, records: {}, settings: { targetRatio: 101 } }]
])('rejects %s without throwing', (_, value) => {
  const result = parseBackup(JSON.stringify(value));
  assert.equal(result.ok, false);
  assert.equal(typeof result.error, 'string');
});
```

Create `tests/web-storage-adapter.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowserAdapter } = require('../web/storage-adapter');

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value)),
    raw: () => data
  };
}

test('browser adapter serializes state under the shared key', () => {
  const storage = memoryStorage();
  const adapter = createBrowserAdapter(storage);
  const state = { schemaVersion: 1, records: {}, settings: { targetRatio: 30 } };
  adapter.set(state);
  assert.equal(storage.raw().has('attendance-helper:v1'), true);
  assert.deepEqual(JSON.parse(adapter.get()), state);
});

test('browser adapter returns empty string when no data exists', () => {
  assert.equal(createBrowserAdapter(memoryStorage()).get(), '');
});
```

- [ ] **Step 2: Run the new tests and verify failure**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/browser-core.test.js tests/backup.test.js tests/web-storage-adapter.test.js
```

Expected: FAIL because browser globals, backup module, and storage adapter do not exist.

- [ ] **Step 3: Convert the pure modules to dual-runtime UMD factories**

Use this branch shape for every pure module:

```js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./calendar'));
  } else {
    root.AttendanceCore = factory(root.AttendanceCalendar);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (calendar) {
  // Move the current module body here unchanged.
  return {
    calculateMonth,
    VALID_STATUSES
  };
});
```

Apply the same pattern with these browser globals:

- `utils/attendance.js` -> `AttendanceCore`
- `utils/storage.js` -> `AttendanceStorage`
- `utils/settings.js` -> `AttendanceSettings`
- `utils/reminder.js` -> `AttendanceReminder`
- `utils/month-view.js` -> `AttendanceMonthView`

Keep every existing CommonJS export name and behavior. `storage.js` may reference `wx` only inside `getWxAdapter`; browser callers always pass an adapter.

- [ ] **Step 4: Implement backup creation and validation**

Create `utils/backup.js` with UMD exports:

```js
const APP = 'attendance-helper-web';
const BACKUP_VERSION = 1;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createBackup(state, now = new Date()) {
  return {
    app: APP,
    schemaVersion: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    records: clone(state.records),
    settings: {
      targetRatio: state.settings.targetRatio
    }
  };
}

function parseBackup(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: '备份不是有效的 JSON 文件' };
  }
  if (!value || value.app !== APP || value.schemaVersion !== BACKUP_VERSION) {
    return { ok: false, error: '不是受支持的到岗记备份' };
  }
  if (
    !value.records ||
    typeof value.records !== 'object' ||
    Array.isArray(value.records) ||
    !value.settings ||
    typeof value.settings.targetRatio !== 'number' ||
    !Number.isFinite(value.settings.targetRatio) ||
    value.settings.targetRatio < 0 ||
    value.settings.targetRatio > 100
  ) {
    return { ok: false, error: '备份中的比例或记录结构无效' };
  }

  for (const [dateKey, status] of Object.entries(value.records)) {
    if (!calendar.parseDateKey(dateKey)) {
      return { ok: false, error: `备份日期不受支持：${dateKey}` };
    }
    if (!calendar.isWorkday(dateKey)) {
      return { ok: false, error: `备份包含非工作日记录：${dateKey}` };
    }
    if (!['office', 'wfh', 'leave'].includes(status)) {
      return { ok: false, error: `备份状态无效：${dateKey}` };
    }
  }

  return {
    ok: true,
    state: {
      schemaVersion: 1,
      records: { ...value.records },
      settings: {
        targetRatio: value.settings.targetRatio,
        lastReminderDate: ''
      }
    }
  };
}
```

Use the module's existing UMD factory pattern and consume `AttendanceCalendar`.

- [ ] **Step 5: Implement the browser storage adapter**

Create `web/storage-adapter.js`:

```js
(function initWebStorage(root) {
  function createBrowserAdapter(
    storage = root.localStorage,
    key = 'attendance-helper:v1'
  ) {
    return {
      get() {
        const value = storage.getItem(key);
        return value === null ? '' : value;
      },
      set(value) {
        storage.setItem(key, JSON.stringify(value));
      }
    };
  }

  const api = { createBrowserAdapter };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceWebStorage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 6: Run all existing and new logic tests**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

Expected: all previous tests still pass, plus browser-core, backup, and storage-adapter tests.

- [ ] **Step 7: Commit**

```powershell
git add utils web/storage-adapter.js tests/browser-core.test.js tests/backup.test.js tests/web-storage-adapter.test.js
git commit -m "feat: share attendance logic with browser"
```

---

### Task 3: 响应式月历网页

**Files:**

- Create: `index.html`
- Create: `web/styles.css`
- Create: `web/app.js`
- Create: `scripts/serve-web.js`
- Create: `tests/web-page-model.test.js`

**Interfaces:**

- Consumes browser globals from Tasks 1–2.
- Produces:
  - `window.AttendanceWebModel.createInitialView({now, state})`
  - `window.AttendanceWebModel.moveMonth({year, month}, delta)`
  - DOM IDs used by `web/app.js`.
- Local server: `node scripts/serve-web.js` on `http://127.0.0.1:4173/`.

- [ ] **Step 1: Write failing web-model tests**

Create `tests/web-page-model.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { createInitialView, moveMonth } = require('../web/web-model');

test('defaults to the current month inside 2026 and 2027', () => {
  const result = createInitialView({
    now: new Date('2027-03-15T08:00:00+08:00'),
    state: {
      records: {},
      settings: { targetRatio: 30, lastReminderDate: '' }
    }
  });
  assert.deepEqual(result.selected, { year: 2027, month: 3 });
  assert.equal(result.coverageNotice, '');
});

test('outside covered years defaults to December 2027 with a notice', () => {
  const result = createInitialView({
    now: new Date('2028-01-02T08:00:00+08:00'),
    state: {
      records: {},
      settings: { targetRatio: 30, lastReminderDate: '' }
    }
  });
  assert.deepEqual(result.selected, { year: 2027, month: 12 });
  assert.match(result.coverageNotice, /2026.*2027/);
});

test('month movement crosses year boundaries and stops at supported edges', () => {
  assert.deepEqual(moveMonth({ year: 2026, month: 12 }, 1), {
    year: 2027,
    month: 1
  });
  assert.deepEqual(moveMonth({ year: 2027, month: 1 }, -1), {
    year: 2026,
    month: 12
  });
  assert.deepEqual(moveMonth({ year: 2026, month: 1 }, -1), {
    year: 2026,
    month: 1
  });
  assert.deepEqual(moveMonth({ year: 2027, month: 12 }, 1), {
    year: 2027,
    month: 12
  });
});
```

- [ ] **Step 2: Run the focused test and verify failure**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/web-page-model.test.js
```

Expected: FAIL because `web/web-model.js` does not exist.

- [ ] **Step 3: Implement the browser-neutral page model**

Create `web/web-model.js`:

```js
(function initWebModel(root) {
  function localDateKey(now) {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function createInitialView({ now, state }) {
    const year = now.getFullYear();
    const supported = year === 2026 || year === 2027;
    return {
      todayKey: localDateKey(now),
      selected: {
        year: supported ? year : 2027,
        month: supported ? now.getMonth() + 1 : 12
      },
      coverageNotice: supported ? '' : '网页版暂未覆盖 2026–2027 年之外的日期'
    };
  }

  function moveMonth(selected, delta) {
    const absolute = selected.year * 12 + (selected.month - 1) + delta;
    const minimum = 2026 * 12;
    const maximum = 2027 * 12 + 11;
    const bounded = Math.min(maximum, Math.max(minimum, absolute));
    return {
      year: Math.floor(bounded / 12),
      month: (bounded % 12) + 1
    };
  }

  const api = { createInitialView, moveMonth, localDateKey };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceWebModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: Build the semantic page shell**

Create `index.html` with:

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'">
  <meta name="theme-color" content="#183b62">
  <title>到岗记</title>
  <link rel="stylesheet" href="./web/styles.css">
</head>
<body>
  <main class="app-shell">
    <header class="app-header">
      <div class="brand"><span class="brand-mark">✓</span><span>到岗记</span></div>
      <button id="settings-open" class="icon-button" type="button" aria-label="设置">⚙</button>
    </header>
    <section id="reminder" class="reminder" aria-live="polite"></section>
    <section class="hero" aria-live="polite">
      <span class="eyebrow">该月还需到岗</span>
      <div class="hero-value"><strong id="remaining-office">0</strong><span>天</span></div>
      <p id="hero-caption"></p>
      <progress id="office-progress" max="100" value="0"></progress>
    </section>
    <section class="mini-stats">
      <article class="mini-card"><span>本月 WFH</span><strong><span id="wfh-days">0</span> 天</strong></article>
      <article class="mini-card"><span>本月请假</span><strong><span id="leave-days">0</span> 天</strong></article>
    </section>
    <section class="month-card">
      <div class="month-head">
        <h1 id="month-title"></h1>
        <nav class="month-nav" aria-label="切换月份">
          <button id="previous-month" type="button" aria-label="上个月">‹</button>
          <span id="year-label">2026</span>
          <button id="next-month" type="button" aria-label="下个月">›</button>
        </nav>
      </div>
      <div class="audit">
        <div><span>本月工作日<small>按日历计算</small></span><strong id="base-workdays">0</strong></div>
        <div><span>剩余工作日<small>明天起 · 扣后续请假</small></span><strong id="remaining-workdays">0</strong></div>
      </div>
      <div id="weekday-row" class="weekday-row" aria-hidden="true"></div>
      <div id="calendar-grid" class="calendar-grid"></div>
    </section>
  </main>
  <div id="settings-backdrop" class="backdrop" hidden></div>
  <section id="settings-panel" class="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title" hidden>
    <div class="panel-head"><h2 id="settings-title">设置</h2><button id="settings-close" type="button">×</button></div>
    <label>到岗比例 <span class="input-row"><input id="ratio-input" type="number" min="0" max="100" step="0.1"><span>%</span></span></label>
    <p id="ratio-error" class="error" role="alert"></p>
    <div class="panel-actions"><button id="ratio-reset" type="button">恢复默认</button><button id="ratio-save" type="button">保存</button></div>
    <hr>
    <button id="export-backup" type="button">导出 JSON 备份</button>
    <label class="import-button">导入 JSON 备份<input id="import-backup" type="file" accept="application/json,.json"></label>
    <p class="privacy-copy">记录只保存在当前浏览器。清理站点数据、删除 PWA 或更换设备后无法恢复。</p>
  </section>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
  <script src="./config/holidays-2026.js"></script>
  <script src="./config/holidays-2027.js"></script>
  <script src="./config/holidays.js"></script>
  <script src="./utils/calendar.js"></script>
  <script src="./utils/attendance.js"></script>
  <script src="./utils/settings.js"></script>
  <script src="./utils/reminder.js"></script>
  <script src="./utils/storage.js"></script>
  <script src="./utils/month-view.js"></script>
  <script src="./utils/backup.js"></script>
  <script src="./web/storage-adapter.js"></script>
  <script src="./web/web-model.js"></script>
  <script src="./web/app.js"></script>
</body>
</html>
```

Create `web/styles.css` with the existing visual system:

```css
:root {
  --ink: #17243d;
  --muted: #718096;
  --navy: #183b62;
  --mint: #238b71;
  --rose: #b44d59;
  --amber: #b36b16;
  --canvas: #f4f5f7;
}
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; background: var(--canvas); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; }
button, input { font: inherit; }
.app-shell { width: min(100%, 480px); margin: 0 auto; padding: 24px 16px 56px; }
.app-header, .month-head, .panel-head { display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 750; }
.brand-mark { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 11px; background: var(--navy); color: #fff; }
.icon-button { width: 36px; height: 36px; border: 0; border-radius: 50%; background: #e7e9ee; color: #5d6a7e; }
.reminder { display: flex; min-height: 40px; align-items: center; margin: 16px 0 12px; padding: 9px 13px; border-radius: 12px; background: #eef1f5; color: #536178; font-size: 13px; }
.hero { padding: 24px 22px 20px; border-radius: 24px; background: var(--navy); color: #fff; box-shadow: 0 14px 30px rgba(24,59,98,.18); }
.eyebrow { color: rgba(255,255,255,.72); font-size: 12px; }
.hero-value { display: flex; align-items: baseline; gap: 6px; }
.hero-value strong { font-size: 68px; line-height: 1; }
.hero p { margin: 8px 0 16px; color: rgba(255,255,255,.72); font-size: 13px; }
.hero progress { width: 100%; height: 8px; border: 0; border-radius: 999px; overflow: hidden; }
.hero progress::-webkit-progress-bar { background: rgba(255,255,255,.15); }
.hero progress::-webkit-progress-value { background: #8de5ca; }
.mini-stats, .audit { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.mini-stats { margin: 11px 0; }
.mini-card, .month-card { border-radius: 19px; background: #fff; box-shadow: 0 7px 18px rgba(25,39,65,.05); }
.mini-card { padding: 13px 15px; color: var(--muted); font-size: 12px; }
.mini-card strong { display: block; margin-top: 5px; color: var(--ink); font-size: 22px; }
.month-card { padding: 18px 11px 16px; }
.month-head { padding: 0 5px 14px; }
.month-title { margin: 0; font-size: 18px; }
.month-nav { display: flex; align-items: center; gap: 10px; color: var(--muted); }
.month-nav button { width: 30px; height: 30px; border: 0; border-radius: 50%; background: #f4f5f7; color: #6f7b8c; }
.audit { margin-bottom: 14px; padding: 11px 0; border-block: 1px solid #e8e9ed; }
.audit > div { display: flex; align-items: center; justify-content: space-between; padding: 0 9px; color: #68768a; font-size: 11px; }
.audit small { display: block; margin-top: 2px; color: #a0a8b4; font-size: 9px; }
.audit strong { color: var(--ink); font-size: 24px; }
.weekday-row, .calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
.weekday-row span { padding: 5px 0 7px; color: #8a96a8; text-align: center; font-size: 11px; }
.calendar-grid { min-height: 350px; }
.empty-cell, .day-cell { min-width: 0; height: 62px; border-radius: 12px; }
.day-cell { display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid transparent; background: #f8f9fa; color: var(--ink); }
.day-cell .date { font-size: 17px; font-weight: 650; }
.day-cell .status { min-height: 11px; margin-top: 5px; color: #a0a9b7; font-size: 9px; }
.day-cell.rest { background: transparent; color: #b4bbc6; }
.day-cell.today { box-shadow: inset 0 0 0 2px var(--navy); }
.day-cell.office { background: #e8f6f1; color: #176550; }
.day-cell.wfh { background: #e9f0f7; color: #214f7a; }
.day-cell.leave { background: #fbecee; color: #963b47; }
.backdrop { position: fixed; inset: 0; z-index: 10; background: rgba(15,23,42,.36); }
.settings-panel { position: fixed; z-index: 11; left: 50%; bottom: 0; width: min(100%, 480px); max-height: 88vh; overflow: auto; padding: 22px 20px 32px; border-radius: 26px 26px 0 0; background: #fff; transform: translateX(-50%); }
.panel-head h2 { margin: 0; }
.settings-panel label { display: block; margin-top: 18px; font-weight: 600; }
.input-row { display: inline-flex; align-items: center; margin-left: 12px; }
.input-row input { width: 86px; padding: 8px; font-size: 24px; }
.panel-actions { display: flex; gap: 10px; margin: 14px 0 20px; }
.panel-actions button, #export-backup, .import-button { min-height: 42px; border: 0; border-radius: 12px; background: #eef1f5; color: #344257; }
.panel-actions button:last-child { background: var(--navy); color: #fff; }
.import-button { display: inline-flex; align-items: center; padding: 0 14px; cursor: pointer; }
.import-button input { display: none; }
.error { min-height: 20px; color: var(--rose); font-size: 12px; }
.privacy-copy { color: var(--muted); font-size: 12px; line-height: 1.65; }
.toast { position: fixed; z-index: 20; left: 50%; bottom: 26px; max-width: 90vw; padding: 10px 16px; border-radius: 999px; background: #17243d; color: #fff; transform: translateX(-50%); }
@media (min-width: 700px) { .app-shell { padding-top: 36px; } .day-cell, .empty-cell { height: 68px; } }
```

- [ ] **Step 5: Implement the initial web controller**

Create `web/app.js` to:

1. Load state through `AttendanceStorage.createStore(AttendanceWebStorage.createBrowserAdapter())`.
2. Create initial view from `AttendanceWebModel.createInitialView`.
3. Render month cells using `AttendanceMonthView.buildMonthView`.
4. Handle day clicks and perform transactional saves.
5. Handle previous/next month.
6. Open and close the settings panel.

Use this controller shape:

```js
(function initAttendanceApp() {
  const Calendar = globalThis.AttendanceCalendar;
  const Core = globalThis.AttendanceCore;
  const MonthView = globalThis.AttendanceMonthView;
  const Storage = globalThis.AttendanceStorage;
  const WebModel = globalThis.AttendanceWebModel;
  const WebStorage = globalThis.AttendanceWebStorage;

  const store = Storage.createStore(
    WebStorage.createBrowserAdapter(window.localStorage)
  );
  const elements = {
    grid: document.querySelector('#calendar-grid'),
    title: document.querySelector('#month-title'),
    year: document.querySelector('#year-label')
  };
  let loaded;
  let selected;
  let todayKey;

  function showToast(message) {
    const toast = document.querySelector('#toast');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 2400);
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

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function render() {
    if (!loaded.ok) return;
    const view = MonthView.buildMonthView({
      year: selected.year,
      month: selected.month,
      todayKey,
      records: loaded.state.records,
      ratio: loaded.state.settings.targetRatio
    });
    elements.title.textContent = `${selected.month} 月`;
    elements.year.textContent = String(selected.year);
    document.querySelector('#remaining-office').textContent = String(view.stats.remainingToOffice);
    document.querySelector('#hero-caption').textContent =
      `该月目标 ${view.stats.target} 天 · 已记录到岗 ${view.stats.officeDays} 天`;
    document.querySelector('#office-progress').value = view.stats.progressPercent;
    document.querySelector('#wfh-days').textContent = String(view.stats.wfhDays);
    document.querySelector('#leave-days').textContent = String(view.stats.leaveDays);
    document.querySelector('#base-workdays').textContent = String(view.stats.baseWorkdays);
    document.querySelector('#remaining-workdays').textContent = String(view.stats.remainingWorkdays);

    elements.grid.replaceChildren();
    for (const cell of view.cells) {
      const item = document.createElement(cell.kind === 'empty' ? 'div' : 'button');
      item.className = cell.kind === 'empty'
        ? 'empty-cell'
        : `day-cell ${cell.isWorkday ? '' : 'rest'} ${cell.isToday ? 'today' : ''} ${cell.status}`;
      if (cell.kind === 'day') {
        item.type = 'button';
        item.dataset.date = cell.dateKey;
        item.disabled = !cell.isWorkday;
        item.innerHTML =
          `<span class="date">${cell.day}</span>` +
          `<span class="status">${cell.isWorkday ? cell.statusLabel : '休'}</span>`;
      }
      elements.grid.append(item);
    }
  }

  function tick(event) {
    const button = event.target.closest('[data-date]');
    if (!button || button.disabled) return;
    const dateKey = button.dataset.date;
    const nextState = cloneState(loaded.state);
    const next = MonthView.cycleStatus(nextState.records[dateKey] || 'none');
    if (next === 'none') delete nextState.records[dateKey];
    else nextState.records[dateKey] = next;
    if (persist(nextState)) render();
  }

  const loadedResult = store.load();
  loaded = loadedResult;
  if (!loaded.ok) {
    document.querySelector('#reminder').textContent = loaded.error;
  }
  const initial = WebModel.createInitialView({
    now: new Date(),
    state: loaded.state
  });
  todayKey = initial.todayKey;
  selected = initial.selected;
  elements.grid.addEventListener('click', tick);
  document.querySelector('#previous-month').addEventListener('click', () => {
    selected = WebModel.moveMonth(selected, -1);
    render();
  });
  document.querySelector('#next-month').addEventListener('click', () => {
    selected = WebModel.moveMonth(selected, 1);
    render();
  });
  render();
})();
```

The settings, backup, reminder, and PWA sections are completed in later tasks; do not leave placeholder UI text in the rendered page.

- [ ] **Step 6: Add a zero-dependency local server**

Create `scripts/serve-web.js` using only `node:http`, `node:fs`, `node:path`, and a content-type map. It must serve the repository root on `127.0.0.1:4173`, default to `index.html`, prevent path traversal, and return 404 for missing files.

- [ ] **Step 7: Run tests and inspect locally**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
& $env:CODEX_MCP_NODE_PATH scripts/serve-web.js
```

Open `http://127.0.0.1:4173/` and verify:

1. The current month is November 2026.
2. November shows 21 workdays and 18 remaining workdays on November 9.
3. Clicking a workday cycles all four states and recalculates immediately.
4. Weekend and holiday cells are disabled.
5. January 2027 is reachable and February 2027 shows 14 workdays.

- [ ] **Step 8: Commit**

```powershell
git add index.html web/styles.css web/app.js web/web-model.js scripts/serve-web.js tests/web-page-model.test.js
git commit -m "feat: add responsive attendance web calendar"
```

---

### Task 4: 设置、备份恢复和每日打开提醒

**Files:**

- Modify: `web/app.js`
- Modify: `index.html`
- Modify: `tests/web-page-model.test.js`
- Create: `web/backup-flow.js`
- Create: `tests/web-backup-flow.test.js`

**Interfaces:**

- Consumes:
  - `AttendanceSettings.parseRatio`
  - `AttendanceBackup.createBackup`
  - `AttendanceBackup.parseBackup`
  - `AttendanceReminder.claimDailyReminder`
  - `AttendanceReminder.getReminderText`
- Produces:
  - Backup filename `attendance-backup-YYYY-MM-DD.json`.
  - Browser download and file reading helpers.
  - Confirmed overwrite flow.
  - `window.AttendanceWebBackup.createDownload({state,todayKey,now})`
  - `window.AttendanceWebBackup.applyImport({text,confirmed})`

- [ ] **Step 1: Write failing backup-flow tests**

Create `tests/web-backup-flow.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDownload, applyImport } = require('../web/backup-flow');

test('export then import preserves only raw state', () => {
  const state = {
    schemaVersion: 1,
    records: { '2027-02-15': 'office' },
    settings: { targetRatio: 35.5, lastReminderDate: '2027-02-15' }
  };
  const download = createDownload({
    state,
    todayKey: '2027-02-15',
    now: new Date('2027-02-15T08:00:00.000Z')
  });
  const imported = applyImport({ text: download.text, confirmed: true });
  assert.equal(download.filename, 'attendance-backup-2027-02-15.json');
  assert.equal(imported.ok, true);
  assert.deepEqual(imported.state.records, state.records);
  assert.equal(imported.state.settings.targetRatio, 35.5);
  assert.equal(imported.state.settings.lastReminderDate, '');
});

test('cancelled import never returns replacement state', () => {
  const download = createDownload({
    state,
    todayKey: '2027-02-15',
    now: new Date('2027-02-15T08:00:00.000Z')
  });
  assert.deepEqual(
    applyImport({ text: download.text, confirmed: false }),
    { ok: false, error: '已取消导入', cancelled: true }
  );
});
```

- [ ] **Step 2: Run the new test**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/web-backup-flow.test.js
```

Expected: FAIL because `web/backup-flow.js` does not exist.

- [ ] **Step 3: Implement the browser-neutral backup flow**

Create `web/backup-flow.js` using the Task 2 `AttendanceBackup` module:

```js
(function initWebBackup(root) {
  const Backup = root.AttendanceBackup ||
    (typeof require === 'function' && require('../utils/backup'));

  function createDownload({ state, todayKey, now = new Date() }) {
    const backup = Backup.createBackup(state, now);
    return {
      filename: `attendance-backup-${todayKey}.json`,
      text: JSON.stringify(backup, null, 2)
    };
  }

  function applyImport({ text, confirmed }) {
    const parsed = Backup.parseBackup(text);
    if (!parsed.ok) return parsed;
    if (!confirmed) return { ok: false, error: '已取消导入', cancelled: true };
    return parsed;
  }

  const api = { createDownload, applyImport };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceWebBackup = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

Add this script immediately before `./web/app.js` in `index.html`:

```html
<script src="./web/backup-flow.js"></script>
```

- [ ] **Step 4: Wire the settings and ratio controls**

Add to `web/app.js`:

- Open/close panel with `hidden`, backdrop click, Escape key.
- Initialize ratio input from loaded state.
- `ratio-reset` sets `30`.
- `ratio-save` uses `AttendanceSettings.parseRatio`.
- Invalid input updates `#ratio-error` and does not save.
- Valid input creates a new state object, saves it, updates `loaded.state`, renders, and closes.

Use this save implementation:

```js
function saveRatio() {
  const parsed = Settings.parseRatio(document.querySelector('#ratio-input').value);
  const error = document.querySelector('#ratio-error');
  if (!parsed.ok) {
    error.textContent = parsed.error;
    return;
  }
  const nextState = cloneState(loaded.state);
  nextState.settings.targetRatio = parsed.value;
  if (!persist(nextState)) return;
  error.textContent = '';
  closeSettings();
  render();
}
```

- [ ] **Step 5: Wire JSON export**

When `#export-backup` is clicked:

```js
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
anchor.click();
URL.revokeObjectURL(url);
```

- [ ] **Step 6: Wire confirmed JSON import**

Read `#import-backup` as text. Parse once with `AttendanceBackup.parseBackup(text)` to show structural errors before prompting. On a valid file ask:

```text
导入将覆盖当前全部记录，是否继续？
```

Only after `window.confirm(...) === true` call:

```js
const applied = WebBackup.applyImport({ text, confirmed: true });
if (!applied.ok) {
  showToast(applied.error);
  return;
}
if (persist(applied.state)) {
  input.value = '';
  render();
  showToast('导入成功');
}
```

Never partially merge.

- [ ] **Step 7: Wire first-open daily reminder**

Add a function that:

1. Refreshes `todayKey` and coverage status from `getNow()`.
2. Computes today's status and current selected-month statistics.
3. Calls `AttendanceReminder.getReminderText`.
4. If the date has not been claimed, transactionally saves `lastReminderDate` and shows a toast once.
5. Calls the same refresh on `document.visibilitychange` when the page becomes visible.

Use this date refresh contract:

```js
const Reminder = globalThis.AttendanceReminder;

function refreshDayAndReminder() {
  if (!loaded.ok) return;
  const now = new Date();
  const current = WebModel.createInitialView({ now, state: loaded.state });
  todayKey = current.todayKey;
  const isTodayWorkday = Calendar.isWorkday(todayKey);
  const status = loaded.state.records[todayKey] || 'none';
  const stats = Core.calculateMonth({
    year: selected.year,
    month: selected.month,
    todayKey,
    records: loaded.state.records,
    ratio: loaded.state.settings.targetRatio
  });
  document.querySelector('#reminder').textContent =
    current.coverageNotice ||
    Reminder.getReminderText({
      isWorkday: isTodayWorkday,
      status,
      remainingToOffice: stats.remainingToOffice
    });
  const claim = Reminder.claimDailyReminder({
    lastReminderDate: loaded.state.settings.lastReminderDate,
    todayKey
  });
  if (!current.coverageNotice && claim.shouldRemind) {
    const nextState = cloneState(loaded.state);
    nextState.settings.lastReminderDate = claim.nextReminderDate;
    if (persist(nextState)) showToast('今日出勤提醒');
  }
  render();
}
```

- [ ] **Step 8: Run tests and manually verify**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
& $env:CODEX_MCP_NODE_PATH scripts/serve-web.js
```

Expected:

- 30.5% saves and recalculates.
- `101`, `-1`, `30.55`, and blank values show errors and preserve saved data.
- Export downloads a JSON file with no reminder date.
- Import requires confirmation and rejects wrong app/version/year/weekend/status/ratio.
- First load shows one reminder; refresh does not repeat it.

- [ ] **Step 9: Commit**

```powershell
git add web/app.js web/backup-flow.js tests/web-page-model.test.js tests/web-backup-flow.test.js
git commit -m "feat: add web settings backup and reminders"
```

---

### Task 5: PWA 离线能力与新版本提示

**Files:**

- Create: `web/icons/attendance.svg`
- Create: `web/manifest.webmanifest`
- Create: `service-worker.js`
- Create: `web/pwa.js`
- Modify: `index.html`
- Create: `tests/pwa-assets.test.js`

**Interfaces:**

- Consumes: site-relative URL `./service-worker.js` and `./web/manifest.webmanifest`.
- Produces:
  - Cache name `attendance-pwa-v1`.
  - Message `{type:'SKIP_WAITING'}`.
  - DOM elements `#update-notice` and `#update-refresh`.

- [ ] **Step 1: Write failing asset tests**

Create `tests/pwa-assets.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('manifest uses relative URLs and standalone display', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'web/manifest.webmanifest'), 'utf8')
  );
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '../');
  assert.equal(manifest.scope, '../');
  assert.equal(manifest.icons.length > 0, true);
});

test('service worker precaches the complete web runtime', async () => {
  const handlers = {};
  let precached = [];
  const context = {
    URL,
    Promise,
    self: {
      location: { origin: 'https://example.test' },
      addEventListener(type, handler) { handlers[type] = handler; },
      skipWaiting() {},
      clients: { claim: async () => {} }
    },
    caches: {
      open: async () => ({
        addAll: async (values) => { precached = values; }
      })
    }
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8'),
    context
  );
  const pending = [];
  handlers.install({ waitUntil: (promise) => pending.push(promise) });
  await Promise.all(pending);
  for (const asset of [
    './index.html',
    './web/styles.css',
    './web/app.js',
    './utils/calendar.js',
    './config/holidays.js'
  ]) {
    assert.equal(precached.includes(asset), true, `${asset} must be precached`);
  }
});
```

- [ ] **Step 2: Run tests and verify failure**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/pwa-assets.test.js
```

Expected: FAIL because the manifest and service worker do not exist.

- [ ] **Step 3: Add the SVG icon and manifest**

Create `web/icons/attendance.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#183b62"/>
  <path d="M132 270l72 72 168-184" fill="none" stroke="#8de5ca"
        stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

Create `web/manifest.webmanifest`:

```json
{
  "name": "到岗记",
  "short_name": "到岗记",
  "description": "本地 WFH、到岗和请假月历",
  "lang": "zh-CN",
  "start_url": "../",
  "scope": "../",
  "display": "standalone",
  "background_color": "#f4f5f7",
  "theme_color": "#183b62",
  "icons": [
    {
      "src": "icons/attendance.svg",
      "sizes": "any",
      "type": "image/svg+xml",
      "purpose": "any maskable"
    }
  ]
}
```

Add these links to `index.html` `<head>`:

```html
<link rel="manifest" href="./web/manifest.webmanifest">
<link rel="icon" href="./web/icons/attendance.svg" type="image/svg+xml">
```

- [ ] **Step 4: Implement the Service Worker**

Create `service-worker.js` with:

```js
const CACHE_NAME = 'attendance-pwa-v1';
const PRECACHE = [
  './',
  './index.html',
  './web/styles.css',
  './web/app.js',
  './web/pwa.js',
  './web/web-model.js',
  './web/storage-adapter.js',
  './web/backup-flow.js',
  './web/manifest.webmanifest',
  './web/icons/attendance.svg',
  './config/holidays-2026.js',
  './config/holidays-2027.js',
  './config/holidays.js',
  './utils/calendar.js',
  './utils/attendance.js',
  './utils/settings.js',
  './utils/reminder.js',
  './utils/storage.js',
  './utils/month-view.js',
  './utils/backup.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
```

- [ ] **Step 5: Register updates without forcing reload**

Create `web/pwa.js`:

```js
(function initPwa(api) {
  if (!('serviceWorker' in navigator)) return;

  let waitingWorker = null;
  const notice = document.querySelector('#update-notice');

  function offerUpdate(worker) {
    waitingWorker = worker;
    notice.hidden = false;
  }

  navigator.serviceWorker.register('./service-worker.js').then((registration) => {
    if (registration.waiting) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          offerUpdate(installing);
        }
      });
    });
  });

  document.querySelector('#update-refresh').addEventListener('click', () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    window.location.reload();
  });
})(window);
```

Add this element before the scripts in `index.html`:

```html
<div id="update-notice" class="update-notice" hidden>
  <span>发现新版本</span>
  <button id="update-refresh" type="button">刷新后生效</button>
</div>
```

Load `./web/pwa.js` as the last script. Style the notice without inline styles.

- [ ] **Step 6: Run tests and verify offline behavior**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
& $env:CODEX_MCP_NODE_PATH scripts/serve-web.js
```

Manual checks:

1. Open the site once over HTTPS or `localhost`.
2. Confirm Service Worker is activated in browser application tools.
3. Enable offline mode and reload; page and controls remain available.
4. Edit a record offline; reload offline; the record remains.
5. Change `CACHE_NAME`, reload with network enabled, and confirm the update notice appears without automatic navigation.
6. Click refresh and confirm the new cache takes effect.

- [ ] **Step 7: Commit**

```powershell
git add index.html service-worker.js web/pwa.js web/manifest.webmanifest web/icons/attendance.svg tests/pwa-assets.test.js
git commit -m "feat: make attendance web app installable and offline"
```

---

### Task 6: GitHub Pages 构建、部署与最终验收

**Files:**

- Create: `scripts/build-web.js`
- Create: `tests/web-build.test.js`
- Create: `.github/workflows/deploy-pages.yml`
- Modify: `package.json`
- Modify: `project.config.json`
- Modify: `.gitignore`
- Modify: `README.md`

**Interfaces:**

- `buildWeb({projectRoot, outDir})` copies only deployment assets.
- `dist-web/` is a self-contained GitHub Pages artifact.
- Workflow runs tests, builds, and deploys `dist-web`.

- [ ] **Step 1: Write the failing build test**

Create `tests/web-build.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildWeb } = require('../scripts/build-web');

test('web build contains runtime assets and excludes miniprogram files', (t) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'attendance-web-'));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  buildWeb({ projectRoot: path.join(__dirname, '..'), outDir });

  for (const file of [
    'index.html',
    'service-worker.js',
    'web/app.js',
    'web/manifest.webmanifest',
    'config/holidays-2027.js',
    'utils/calendar.js',
    'utils/backup.js'
  ]) {
    assert.equal(fs.existsSync(path.join(outDir, file)), true, file);
  }
  assert.equal(fs.existsSync(path.join(outDir, 'pages')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'tests')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'docs')), false);
});
```

- [ ] **Step 2: Run the build test and verify failure**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/web-build.test.js
```

Expected: FAIL because `scripts/build-web.js` does not exist.

- [ ] **Step 3: Implement the explicit allow-list build**

Create `scripts/build-web.js`:

```js
const fs = require('node:fs');
const path = require('node:path');

const COPY_FILES = [
  'index.html',
  'service-worker.js'
];
const COPY_DIRS = [
  'web',
  'config',
  'utils'
];

function copyDirectory(source, destination) {
  fs.cpSync(source, destination, { recursive: true });
}

function buildWeb({ projectRoot, outDir }) {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const file of COPY_FILES) {
    fs.copyFileSync(
      path.join(projectRoot, file),
      path.join(outDir, file)
    );
  }
  for (const directory of COPY_DIRS) {
    copyDirectory(
      path.join(projectRoot, directory),
      path.join(outDir, directory)
    );
  }
}

if (require.main === module) {
  buildWeb({
    projectRoot: path.resolve(__dirname, '..'),
    outDir: path.resolve(__dirname, '..', 'dist-web')
  });
}

module.exports = { buildWeb };
```

The test supplies a temporary `outDir`; the command-line entry uses `dist-web`.

- [ ] **Step 4: Add build commands and package exclusions**

Update `package.json`:

```json
{
  "name": "attendance-helper-miniprogram",
  "version": "0.2.0",
  "private": true,
  "scripts": {
    "test": "node --test tests/*.test.js",
    "build:web": "node scripts/build-web.js",
    "serve:web": "node scripts/serve-web.js"
  }
}
```

Add `dist-web/` to `.gitignore`.

Update `project.config.json` `packOptions.ignore` to also exclude:

```json
{ "type": "folder", "value": ".github" }
{ "type": "folder", "value": "scripts" }
{ "type": "folder", "value": "web" }
{ "type": "file", "value": "index.html" }
{ "type": "file", "value": "manifest.webmanifest" }
{ "type": "file", "value": "service-worker.js" }
```

Keep existing ignores. Do not exclude `config/` or `utils/`, because the mini program still imports them.

- [ ] **Step 5: Add the GitHub Pages deployment workflow**

Create `.github/workflows/deploy-pages.yml`:

```yaml
name: Deploy attendance web

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: node --test tests/*.test.js
      - run: node scripts/build-web.js
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist-web

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 6: Update README**

Add sections that state:

- Web preview command: `node scripts/serve-web.js`.
- Web address: `https://nistan0302.github.io/Git/`.
- Install from a supported browser using “添加到主屏幕”.
- Data stays in the current browser and should be exported before clearing site data.
- 2026–2027 coverage.
- GitHub Actions handles deployment after pushes to `main`.
- GitHub Pages repository setting must use GitHub Actions as its source.

- [ ] **Step 7: Run the complete local verification**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
& $env:CODEX_MCP_NODE_PATH scripts/build-web.js
```

Verify `dist-web` contains only:

```text
index.html
service-worker.js
web/
config/
utils/
```

Open every HTML/CSS/JS/JSON file in the build as UTF-8 and confirm no missing local URL in `index.html`, the manifest, or `PRECACHE`.

- [ ] **Step 8: Commit and push**

```powershell
git add scripts/build-web.js tests/web-build.test.js .github/workflows/deploy-pages.yml package.json project.config.json .gitignore README.md
git commit -m "build: deploy attendance pwa to GitHub Pages"
git push origin main
```

- [ ] **Step 9: Verify deployment**

1. Open the repository Actions page and confirm “Deploy attendance web” succeeds.
2. Open `https://nistan0302.github.io/Git/`.
3. Verify HTTPS, manifest, Service Worker, 2026/2027 navigation, record persistence, export/import, offline reload, and update notice.
4. Confirm GitHub Pages source is GitHub Actions. If repository settings prevent the deployment, enable “Settings → Pages → Build and deployment → Source → GitHub Actions”.
5. Record the successful workflow run and website response in the final handoff.
