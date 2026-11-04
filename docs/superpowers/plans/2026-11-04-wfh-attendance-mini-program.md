# 到岗记微信小程序 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个无需 AppID、账号或服务器即可在微信开发者工具测试号中运行的 2026 年 WFH/到岗/请假月历小程序。

**Architecture:** 使用原生 WXML、WXSS 和 CommonJS JavaScript。计算、存储、提醒文案拆成无页面依赖的纯模块并先用 Node `node:test` 验证；月历主页和设置页只负责调用这些模块。所有记录保存在微信本地存储，节假日使用内置 2026 数据。

**Tech Stack:** 微信小程序原生框架、JavaScript CommonJS、WXSS、Node.js `node:test`、微信开发者工具测试号。

**Spec:** `docs/superpowers/specs/2026-11-04-wfh-attendance-mini-program-design.md`

## Global Constraints

- 产品仅覆盖 2026-01-01 至 2026-12-31；其他年份显示覆盖提示，不参与计算。
- 不请求账号、定位、网络接口、云开发或订阅消息；不添加第三方 UI 依赖。
- 每个工作日只能有一个状态：`office`、`wfh`、`leave`；未记录状态从映射中删除。
- 点击状态循环固定为 `none -> office -> wfh -> leave -> none`。
- 任何周六、周日都不是工作日，包括官方补班周末和主动到公司的周末。
- 普通法定节假日只扣法定当天：`2026-01-01`、`2026-04-05`、`2026-05-01`、`2026-05-02`、`2026-06-19`、`2026-09-25`、`2026-10-01`、`2026-10-02`、`2026-10-03`。
- 春节完整遵循官方 `2026-02-15` 至 `2026-02-23` 假期；周末仍排除，2 月 14 日和 28 日补班不计工作日。
- 到岗比例默认 `30`，允许 `0` 到 `100`、最多一位小数；目标为 `Math.ceil(max(0, 本月工作日 - 本月请假) * ratio / 100)`。
- `还需到岗 = Math.max(0, 目标 - 到岗记录数)`。
- `剩余工作日`只统计选中月份中晚于今天的法定工作日，并扣除这些日期中状态为 `leave` 的记录。
- 历史、当前和未来月份均可编辑；未来状态立即参与当月统计。
- 同一天第一次进入前台显示一次提醒；页面始终保留提醒条。
- 本地数据清理后不可恢复；设置页必须明确说明。
- 不使用 Git 提交前先确认 Git 可用；当前执行环境未安装 Git，不得声称已提交。

## Collaboration and Review

- WorkBuddy owns Tasks 1–3 (calendar, calculation, storage/reminder helpers) in sequence.
- The primary agent owns Tasks 4–6 (project shell, pages, and integration) after WorkBuddy's reviewed interfaces exist.
- Each task is reviewed by the other agent against its task text before the next dependent task starts.
- WorkBuddy performs the final independent requirement audit in Task 7; the primary agent runs the complete test suite and resolves every finding.
- Never dispatch implementation tasks that modify the same files in parallel.

---

### Task 1: 2026 日历与法定工作日

**Files:**

- Create: `package.json`
- Create: `config/holidays-2026.js`
- Create: `utils/calendar.js`
- Create: `tests/calendar.test.js`

**Interfaces:**

- Consumes: Node built-in `node:test` and `node:assert/strict`.
- Produces:
  - `HOLIDAYS_2026: Set<string>`
  - `toDateKey(year: number, month: number, day: number): string`
  - `parseDateKey(dateKey: string): {year:number, month:number, day:number}|null`
  - `isWorkday(dateKey: string): boolean`
  - `getMonthMeta(year: number, month: number): {year:number, month:number, firstWeekday:number, daysInMonth:number, workingDays:number}`
  - `getMonthDays(year: number, month: number): Array<{dateKey:string, day:number, weekday:number, isWeekend:boolean, isHoliday:boolean, isWorkday:boolean}>`

- [ ] **Step 1: Write the failing calendar tests**

Create `tests/calendar.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getMonthMeta,
  getMonthDays,
  isWorkday,
  parseDateKey,
  toDateKey
} = require('../utils/calendar');

test('formats and parses date keys without timezone shifts', () => {
  assert.equal(toDateKey(2026, 2, 3), '2026-02-03');
  assert.deepEqual(parseDateKey('2026-02-03'), { year: 2026, month: 2, day: 3 });
  assert.equal(parseDateKey('2026-02-30'), null);
});

test('uses weekday count minus the selected 2026 holiday rules', () => {
  assert.equal(getMonthMeta(2026, 1).workingDays, 21);
  assert.equal(getMonthMeta(2026, 2).workingDays, 14);
  assert.equal(getMonthMeta(2026, 4).workingDays, 22);
  assert.equal(getMonthMeta(2026, 11).workingDays, 21);
});

test('weekend makeup days and weekend office days are never workdays', () => {
  assert.equal(isWorkday('2026-02-14'), false);
  assert.equal(isWorkday('2026-02-28'), false);
  assert.equal(isWorkday('2026-05-09'), false);
  assert.equal(isWorkday('2026-10-10'), false);
});

test('Spring Festival follows the full official break on weekdays', () => {
  for (let day = 16; day <= 20; day += 1) {
    assert.equal(isWorkday(`2026-02-${day}`), false);
  }
  assert.equal(isWorkday('2026-02-23'), false);
  assert.equal(isWorkday('2026-02-24'), true);
});

test('ordinary holidays remove only their statutory date', () => {
  assert.equal(isWorkday('2026-04-05'), false);
  assert.equal(isWorkday('2026-04-06'), true);
  assert.equal(isWorkday('2026-05-01'), false);
  assert.equal(isWorkday('2026-05-04'), true);
  assert.equal(isWorkday('2026-10-01'), false);
  assert.equal(isWorkday('2026-10-05'), true);
});

test('month days expose display metadata', () => {
  const days = getMonthDays(2026, 11);
  assert.equal(days.length, 30);
  assert.equal(days[0].dateKey, '2026-11-01');
  assert.equal(days[0].weekday, 0);
  assert.equal(days[0].isWeekend, true);
  assert.equal(days[3].isWorkday, true);
});

test('rejects months outside the bundled year', () => {
  assert.throws(() => getMonthMeta(2027, 1), /2026/);
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run:

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/calendar.test.js
```

Expected: FAIL because `utils/calendar.js` cannot be found.

- [ ] **Step 3: Add the test command and bundled holiday data**

Create `package.json`:

```json
{
  "name": "attendance-helper-miniprogram",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "test": "node --test tests/*.test.js"
  }
}
```

Create `config/holidays-2026.js`:

```js
// Source: 国办发明电〔2025〕7号.
// Ordinary festivals use only their statutory dates; Spring Festival uses
// the complete official period. Weekends are excluded again by calendar.js.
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

module.exports = {
  HOLIDAYS_2026: new Set([...ORDINARY_HOLIDAYS, ...SPRING_FESTIVAL_PERIOD])
};
```

- [ ] **Step 4: Implement the calendar module**

Create `utils/calendar.js`:

```js
const { HOLIDAYS_2026 } = require('../config/holidays-2026');

const SUPPORTED_YEAR = 2026;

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
  if (year !== SUPPORTED_YEAR || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) return null;
  return { year, month, day };
}

function assertSupportedMonth(year, month) {
  if (year !== SUPPORTED_YEAR) throw new RangeError('Only 2026 is supported');
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('Month must be an integer from 1 to 12');
  }
}

function getWeekday(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function isHoliday(dateKey) {
  return HOLIDAYS_2026.has(dateKey);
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

module.exports = {
  SUPPORTED_YEAR,
  toDateKey,
  parseDateKey,
  isHoliday,
  isWeekend,
  isWorkday,
  getMonthMeta,
  getMonthDays
};
```

- [ ] **Step 5: Run the calendar tests**

Run:

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/calendar.test.js
```

Expected: all tests pass, including 2026-04-06 and 2026-10-05 as workdays.

- [ ] **Step 6: Commit when Git is available**

```powershell
git add package.json config/holidays-2026.js utils/calendar.js tests/calendar.test.js
git commit -m "feat: add 2026 workday calendar"
```

---

### Task 2: 月度到岗、WFH、请假与剩余工作日计算

**Files:**

- Create: `utils/attendance.js`
- Create: `tests/attendance.test.js`

**Interfaces:**

- Consumes: `getMonthDays(year, month)` and `getMonthMeta(year, month)` from `utils/calendar.js`.
- Produces: `calculateMonth({year, month, todayKey, records, ratio}): MonthStats`.
- `MonthStats` fields:
  - `baseWorkingDays:number`
  - `leaveDays:number`
  - `adjustedWorkingDays:number`
  - `target:number`
  - `officeDays:number`
  - `wfhDays:number`
  - `remainingToOffice:number`
  - `remainingWorkdays:number`

- [ ] **Step 1: Write the failing attendance tests**

Create `tests/attendance.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateMonth } = require('../utils/attendance');

function month(records = {}, ratio = 30) {
  return calculateMonth({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records,
    ratio
  });
}

test('21 workdays with no leave requires 7 office days', () => {
  assert.equal(month().target, 7);
});

test('one and two leave days produce targets 6 and 6', () => {
  assert.equal(month({ '2026-11-02': 'leave' }).target, 6);
  assert.equal(month({ '2026-11-02': 'leave', '2026-11-03': 'leave' }).target, 6);
});

test('office, WFH, leave, and remaining totals are calculated separately', () => {
  const stats = month({
    '2026-11-02': 'office',
    '2026-11-03': 'wfh',
    '2026-11-05': 'leave',
    '2026-11-06': 'office'
  });
  assert.equal(stats.officeDays, 2);
  assert.equal(stats.wfhDays, 1);
  assert.equal(stats.leaveDays, 1);
  assert.equal(stats.target, 6);
  assert.equal(stats.remainingToOffice, 4);
});

test('over-completion clamps remaining office days to zero', () => {
  const records = {};
  for (const day of [2, 3, 4, 5, 6, 9, 10, 11]) {
    records[`2026-11-${String(day).padStart(2, '0')}`] = 'office';
  }
  assert.equal(month(records).remainingToOffice, 0);
});

test('remaining workdays start tomorrow and exclude future leave only', () => {
  const records = {
    '2026-11-03': 'leave',
    '2026-11-04': 'leave',
    '2026-11-05': 'leave',
    '2026-11-06': 'wfh'
  };
  assert.equal(month(records).remainingWorkdays, 17);
});

test('future office and WFH records are included immediately', () => {
  const stats = month({
    '2026-11-20': 'office',
    '2026-11-23': 'wfh'
  });
  assert.equal(stats.officeDays, 1);
  assert.equal(stats.wfhDays, 1);
});

test('ratio changes use the configured percentage', () => {
  assert.equal(month({}, 50).target, 11);
});

test('leave above available workdays clamps the target to zero', () => {
  const records = {};
  for (let day = 1; day <= 30; day += 1) {
    records[`2026-11-${String(day).padStart(2, '0')}`] = 'leave';
  }
  const stats = month(records);
  assert.equal(stats.adjustedWorkingDays, 0);
  assert.equal(stats.target, 0);
});
```

- [ ] **Step 2: Run the tests and verify they fail**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/attendance.test.js
```

Expected: FAIL because `utils/attendance.js` does not exist.

- [ ] **Step 3: Implement the calculation module**

Create `utils/attendance.js`:

```js
const { getMonthDays, getMonthMeta, isWorkday } = require('./calendar');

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

module.exports = { calculateMonth, VALID_STATUSES };
```

- [ ] **Step 4: Run calendar and attendance tests**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/calendar.test.js tests/attendance.test.js
```

Expected: every test passes.

- [ ] **Step 5: Commit when Git is available**

```powershell
git add utils/attendance.js tests/attendance.test.js
git commit -m "feat: calculate monthly attendance target"
```

---

### Task 3: 本地状态、记录校验、比例与提醒日期

**Files:**

- Create: `utils/storage.js`
- Create: `utils/settings.js`
- Create: `utils/reminder.js`
- Create: `tests/storage.test.js`
- Create: `tests/settings.test.js`
- Create: `tests/reminder.test.js`

**Interfaces:**

- Consumes: `isWorkday(dateKey)` from `utils/calendar.js`.
- Produces:
  - `DEFAULT_STATE`
  - `createStore(adapter): {load():LoadResult, save(state):SaveResult}`
  - `parseRatio(input): {ok:true,value:number}|{ok:false,error:string}`
  - `getReminderText({isWorkday, status, remainingToOffice}):string`
- Storage shape:

```js
{
  schemaVersion: 1,
  records: { '2026-11-04': 'office' },
  settings: { targetRatio: 30, lastReminderDate: '2026-11-04' }
}
```

- [ ] **Step 1: Write failing storage, settings, and reminder tests**

Create `tests/storage.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../utils/storage');

function memoryAdapter(initial = '') {
  let value = initial;
  return {
    get: () => value,
    set: (next) => { value = next; },
    raw: () => value
  };
}

test('missing storage returns defaults', () => {
  const store = createStore(memoryAdapter(''));
  const result = store.load();
  assert.equal(result.ok, true);
  assert.equal(result.state.settings.targetRatio, 30);
});

test('state round-trips without changing records', () => {
  const store = createStore(memoryAdapter(''));
  const state = {
    schemaVersion: 1,
    records: { '2026-11-04': 'office' },
    settings: { targetRatio: 30, lastReminderDate: '2026-11-04' }
  };
  assert.equal(store.save(state).ok, true);
  assert.deepEqual(store.load().state, state);
});

test('corrupt JSON is reported and raw content is preserved', () => {
  const adapter = memoryAdapter('{broken');
  const result = createStore(adapter).load();
  assert.equal(result.ok, false);
  assert.match(result.error, /本地数据无法读取/);
  assert.equal(adapter.raw(), '{broken');
});

test('records on non-workdays are rejected', () => {
  const store = createStore(memoryAdapter(''));
  const state = {
    schemaVersion: 1,
    records: { '2026-11-07': 'office' },
    settings: { targetRatio: 30, lastReminderDate: '' }
  };
  const result = store.save(state);
  assert.equal(result.ok, false);
  assert.match(result.error, /非工作日/);
});

test('invalid saved ratios are rejected rather than displayed', () => {
  const store = createStore(memoryAdapter(''));
  const state = {
    schemaVersion: 1,
    records: {},
    settings: { targetRatio: 101, lastReminderDate: '' }
  };
  const result = store.save(state);
  assert.equal(result.ok, false);
  assert.match(result.error, /到岗比例/);
});
```

Create `tests/settings.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRatio } = require('../utils/settings');

test('accepts ratio input with zero or one decimal place', () => {
  assert.deepEqual(parseRatio('30'), { ok: true, value: 30 });
  assert.deepEqual(parseRatio('30.5'), { ok: true, value: 30.5 });
  assert.deepEqual(parseRatio('100.0'), { ok: true, value: 100 });
  assert.deepEqual(parseRatio('0'), { ok: true, value: 0 });
});

test('rejects malformed or out-of-range ratio input', () => {
  assert.equal(parseRatio('30.55').ok, false);
  assert.equal(parseRatio('-1').ok, false);
  assert.equal(parseRatio('101').ok, false);
  assert.equal(parseRatio('abc').ok, false);
  assert.equal(parseRatio('').ok, false);
});
```

Create `tests/reminder.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { getReminderText } = require('../utils/reminder');

test('prompts on an unrecorded workday', () => {
  assert.match(getReminderText({
    isWorkday: true,
    status: 'none',
    remainingToOffice: 4
  }), /请记录今天/);
});

test('reports today status and remaining office days', () => {
  assert.equal(getReminderText({
    isWorkday: true,
    status: 'wfh',
    remainingToOffice: 3
  }), '今天已记录为 WFH，还需到岗 3 天');
});

test('does not ask for a record on rest days', () => {
  assert.equal(getReminderText({
    isWorkday: false,
    status: 'none',
    remainingToOffice: 3
  }), '今天休息，无需记录');
});
```

- [ ] **Step 2: Run the new tests and verify they fail**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/storage.test.js tests/settings.test.js tests/reminder.test.js
```

Expected: FAIL because the three modules do not exist.

- [ ] **Step 3: Implement settings and reminder helpers**

Create `utils/settings.js`:

```js
function parseRatio(input) {
  const text = String(input).trim();
  if (!/^(?:100(?:\.0)?|\d{1,2}(?:\.\d)?)$/.test(text)) {
    return { ok: false, error: '请输入 0 到 100，最多一位小数' };
  }
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    return { ok: false, error: '请输入 0 到 100，最多一位小数' };
  }
  return { ok: true, value };
}

module.exports = { parseRatio };
```

Create `utils/reminder.js`:

```js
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

module.exports = { getReminderText };
```

- [ ] **Step 4: Implement storage with injected adapter**

Create `utils/storage.js`:

```js
const { isWorkday } = require('./calendar');

const STORAGE_KEY = 'attendance-helper:v1';
const DEFAULT_STATE = {
  schemaVersion: 1,
  records: {},
  settings: { targetRatio: 30, lastReminderDate: '' }
};

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function validState(value) {
  return Boolean(
    value &&
    value.schemaVersion === 1 &&
    value.records &&
    typeof value.records === 'object' &&
    !Array.isArray(value.records) &&
    value.settings &&
    typeof value.settings.targetRatio === 'number' &&
    Number.isFinite(value.settings.targetRatio) &&
    value.settings.targetRatio >= 0 &&
    value.settings.targetRatio <= 100 &&
    typeof value.settings.lastReminderDate === 'string'
  );
}

function getWxAdapter() {
  return {
    get: () => wx.getStorageSync(STORAGE_KEY),
    set: (value) => wx.setStorageSync(STORAGE_KEY, value)
  };
}

function createStore(adapter = getWxAdapter()) {
  return {
    load() {
      let raw;
      try {
        raw = adapter.get();
      } catch (error) {
        return { ok: false, error: '本地数据无法读取', state: cloneDefaults() };
      }
      if (raw === '' || raw === undefined || raw === null) {
        return { ok: true, state: cloneDefaults() };
      }
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!validState(parsed)) throw new Error('invalid state');
        return { ok: true, state: parsed };
      } catch (error) {
        return { ok: false, error: '本地数据无法读取，请先保留现有数据', state: cloneDefaults() };
      }
    },

    save(state) {
      if (
        state &&
        state.settings &&
        (
          typeof state.settings.targetRatio !== 'number' ||
          !Number.isFinite(state.settings.targetRatio) ||
          state.settings.targetRatio < 0 ||
          state.settings.targetRatio > 100
        )
      ) {
        return { ok: false, error: '到岗比例必须在 0 到 100 之间' };
      }
      if (!validState(state)) return { ok: false, error: '数据格式无效' };
      for (const [dateKey, status] of Object.entries(state.records)) {
        if (!isWorkday(dateKey)) return { ok: false, error: `${dateKey} 是非工作日` };
        if (!['office', 'wfh', 'leave'].includes(status)) {
          return { ok: false, error: `${dateKey} 的状态无效` };
        }
      }
      try {
        adapter.set(state);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: '本地数据保存失败' };
      }
    }
  };
}

module.exports = { DEFAULT_STATE, STORAGE_KEY, createStore };
```

- [ ] **Step 5: Run all unit tests**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

Expected: calendar, attendance, storage, settings, and reminder tests all pass.

- [ ] **Step 6: Commit when Git is available**

```powershell
git add utils/storage.js utils/settings.js utils/reminder.js tests/storage.test.js tests/settings.test.js tests/reminder.test.js
git commit -m "feat: persist attendance state locally"
```

---

### Task 4: 原生小程序骨架与设置页

**Files:**

- Create: `project.config.json`
- Create: `app.js`
- Create: `app.json`
- Create: `app.wxss`
- Create: `sitemap.json`
- Create: `pages/index/index.js`
- Create: `pages/index/index.json`
- Create: `pages/index/index.wxml`
- Create: `pages/index/index.wxss`
- Create: `pages/settings/settings.js`
- Create: `pages/settings/settings.json`
- Create: `pages/settings/settings.wxml`
- Create: `pages/settings/settings.wxss`

**Interfaces:**

- Consumes: `createStore`, `parseRatio`, and the default state shipped by Task 3.
- Produces: a runnable project with test AppID and a settings page that updates the persisted ratio.

- [ ] **Step 1: Create the runnable mini program shell**

Create `project.config.json`:

```json
{
  "description": "到岗记本地试用版",
  "compileType": "miniprogram",
  "miniprogramRoot": "./",
  "projectname": "attendance-helper",
  "appid": "touristappid",
  "libVersion": "trial",
  "setting": {
    "es6": true,
    "postcss": true,
    "minified": true,
    "urlCheck": false
  }
}
```

Create `app.js`:

```js
App({});
```

Create `app.json`:

```json
{
  "pages": [
    "pages/index/index",
    "pages/settings/settings"
  ],
  "window": {
    "navigationStyle": "custom",
    "backgroundColor": "#f4f5f7",
    "backgroundTextStyle": "dark"
  },
  "sitemapLocation": "sitemap.json",
  "lazyCodeLoading": "requiredComponents"
}
```

Create `app.wxss`:

```css
page {
  min-height: 100%;
  background: #f4f5f7;
  color: #17243d;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
}

button::after {
  border: 0;
}
```

Create `sitemap.json`:

```json
{
  "desc": "本地个人记录工具，不提供页面索引内容",
  "rules": [{ "action": "disallow", "page": "*" }]
}
```

Create temporary placeholder `pages/index/index.*` files so the project opens. The next task replaces the WXML/WXSS/JS with the month view:

```js
Page({ onLoad() { wx.redirectTo({ url: '/pages/settings/settings' }); } });
```

```xml
<view>正在打开设置页...</view>
```

```css
view { padding: 40rpx; }
```

```json
{
  "navigationBarTitleText": "到岗记"
}
```

- [ ] **Step 2: Build the settings page**

Create `pages/settings/settings.js`:

```js
const { createStore } = require('../../utils/storage');
const { parseRatio } = require('../../utils/settings');

Page({
  data: {
    ratioText: '30',
    error: '',
    storageError: ''
  },

  onLoad() {
    const result = createStore().load();
    if (!result.ok) {
      this.setData({ storageError: result.error });
      return;
    }
    this.state = result.state;
    this.setData({ ratioText: String(result.state.settings.targetRatio) });
  },

  onRatioInput(event) {
    this.setData({ ratioText: event.detail.value, error: '' });
  },

  saveRatio() {
    if (!this.state) return;
    const parsed = parseRatio(this.data.ratioText);
    if (!parsed.ok) {
      this.setData({ error: parsed.error });
      return;
    }
    const nextState = {
      ...this.state,
      settings: { ...this.state.settings, targetRatio: parsed.value }
    };
    const saved = createStore().save(nextState);
    if (!saved.ok) {
      this.setData({ storageError: saved.error });
      return;
    }
    this.state = nextState;
    wx.showToast({ title: '已保存', icon: 'success' });
    wx.navigateBack();
  },

  resetRatio() {
    this.setData({ ratioText: '30', error: '' });
  },

  goBack() {
    wx.navigateBack();
  }
});
```

Create `pages/settings/settings.wxml`:

```xml
<view class="settings-page">
  <view class="page-head">
    <button class="back" bindtap="goBack" aria-label="返回">‹</button>
    <text class="page-title">设置</text>
    <view class="head-spacer"></view>
  </view>

  <view class="section-card">
    <text class="section-label">到岗要求</text>
    <view class="ratio-row">
      <input class="ratio-input" type="digit" value="{{ratioText}}" bindinput="onRatioInput" />
      <text class="ratio-unit">%</text>
    </view>
    <text class="help">默认 30%，支持 0–100，最多一位小数。</text>
    <text wx:if="{{error}}" class="error">{{error}}</text>
    <view class="actions">
      <button class="secondary" bindtap="resetRatio">恢复默认</button>
      <button class="primary" bindtap="saveRatio">保存</button>
    </view>
  </view>

  <view class="section-card explanation">
    <text class="section-label">数据范围</text>
    <text class="body-copy">节假日数据覆盖 2026 年 1–12 月。</text>
    <text class="body-copy">记录只保存在当前微信本地环境。清理微信数据、删除小程序或更换设备后无法恢复。</text>
    <text wx:if="{{storageError}}" class="error">{{storageError}}</text>
  </view>
</view>
```

Create `pages/settings/settings.wxss`:

```css
.settings-page { min-height: 100vh; padding: 40rpx 32rpx 80rpx; box-sizing: border-box; }
.page-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 44rpx; }
.back, .head-spacer { width: 64rpx; height: 64rpx; }
.back { padding: 0; background: #e7e9ee; border-radius: 50%; color: #5d6a7e; font-size: 44rpx; line-height: 64rpx; }
.page-title { font-size: 34rpx; font-weight: 700; }
.section-card { margin-bottom: 24rpx; padding: 32rpx; border-radius: 28rpx; background: #fff; }
.section-label { display: block; margin-bottom: 24rpx; color: #68768a; font-size: 24rpx; font-weight: 600; }
.ratio-row { display: flex; align-items: center; }
.ratio-input { width: 220rpx; font-size: 64rpx; font-weight: 700; }
.ratio-unit { margin-left: 10rpx; font-size: 32rpx; }
.help, .body-copy { display: block; margin-top: 14rpx; color: #718096; font-size: 24rpx; line-height: 1.7; }
.error { display: block; margin-top: 16rpx; color: #b44d59; font-size: 24rpx; }
.actions { display: flex; gap: 20rpx; margin-top: 28rpx; }
.actions button { flex: 1; border-radius: 18rpx; font-size: 28rpx; }
.secondary { background: #eef1f5; color: #526078; }
.primary { background: #183b62; color: #fff; }
.explanation { padding-bottom: 36rpx; }
```

Create `pages/settings/settings.json`:

```json
{
  "navigationStyle": "custom"
}
```

- [ ] **Step 3: Run automated tests again**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

Expected: all tests still pass.

- [ ] **Step 4: Verify with WeChat Developer Tools**

Run:

1. Import `E:\AI work\Codex 工作空间\微信小程序` with test AppID.
2. Confirm the temporary index redirects to settings.
3. Enter `30.5`, save, reopen settings, and confirm `30.5` persists.
4. Enter `101`, save, and confirm the error message appears without replacing the saved value.

Expected: all four checks succeed.

- [ ] **Step 5: Commit when Git is available**

```powershell
git add project.config.json app.js app.json app.wxss sitemap.json pages/index pages/settings
git commit -m "feat: scaffold mini program and settings"
```

---

### Task 5: 月历视图模型与完整月历页面

**Files:**

- Create: `utils/month-view.js`
- Create: `tests/month-view.test.js`
- Modify: `pages/index/index.js`
- Modify: `pages/index/index.wxml`
- Modify: `pages/index/index.wxss`
- Modify: `pages/index/index.json`

**Interfaces:**

- Consumes:
  - `calculateMonth` from `utils/attendance.js`.
  - `getMonthDays` and `SUPPORTED_YEAR` from `utils/calendar.js`.
- Produces:
  - `buildMonthView({year, month, todayKey, records, ratio}): {cells, stats, title}`
  - `cycleStatus(status): 'office'|'wfh'|'leave'|'none'`
- Each cell has a unique `key`. Empty cells use `{kind:'empty', key:string}`. Day cells use `{kind:'day', key:string, dateKey:string, day:number, status:string, statusLabel:string, isWeekend:boolean, isHoliday:boolean, isWorkday:boolean, isToday:boolean}`.
- `stats.progressPercent` is a number from 0 to 100 and is safe to bind directly in WXML.

- [ ] **Step 1: Write failing view-model tests**

Create `tests/month-view.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMonthView, cycleStatus } = require('../utils/month-view');

test('places leading empty cells before November 1', () => {
  const view = buildMonthView({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records: {},
    ratio: 30
  });
  assert.equal(view.cells.filter((cell) => cell.kind === 'empty').length, 6);
  assert.equal(view.cells[6].dateKey, '2026-11-01');
});

test('maps saved status to labels and today marker', () => {
  const view = buildMonthView({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records: { '2026-11-02': 'office' },
    ratio: 30
  });
  const dayTwo = view.cells.find((cell) => cell.dateKey === '2026-11-02');
  const dayFour = view.cells.find((cell) => cell.dateKey === '2026-11-04');
  assert.equal(dayTwo.statusLabel, '到岗');
  assert.equal(dayFour.isToday, true);
});

test('cycles through all four states', () => {
  assert.equal(cycleStatus('none'), 'office');
  assert.equal(cycleStatus('office'), 'wfh');
  assert.equal(cycleStatus('wfh'), 'leave');
  assert.equal(cycleStatus('leave'), 'none');
});
```

- [ ] **Step 2: Run the test and verify it fails**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/month-view.test.js
```

Expected: FAIL because `utils/month-view.js` does not exist.

- [ ] **Step 3: Implement the view model**

Create `utils/month-view.js`:

```js
const { calculateMonth } = require('./attendance');
const { getMonthDays, getMonthMeta } = require('./calendar');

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

module.exports = { buildMonthView, cycleStatus };
```

- [ ] **Step 4: Build the complete month page**

Replace `pages/index/index.js` with:

```js
const { SUPPORTED_YEAR, isWorkday, toDateKey } = require('../../utils/calendar');
const { createStore } = require('../../utils/storage');
const { buildMonthView, cycleStatus } = require('../../utils/month-view');
const { getReminderText } = require('../../utils/reminder');

function localTodayKey() {
  const now = new Date();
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
    statusBarHeight: 20,
    canGoPrevious: true,
    canGoNext: true
  },

  onLoad() {
    const now = new Date();
    const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const month = now.getFullYear() === SUPPORTED_YEAR ? now.getMonth() + 1 : 12;
    this.todayKey = localTodayKey();
    this.setData({
      month,
      statusBarHeight: windowInfo.statusBarHeight || 20,
      coverageNotice: now.getFullYear() === SUPPORTED_YEAR ? '' : '试用版暂未覆盖当前年份'
    });
    this.loadAndRender();
  },

  onShow() {
    this.loadAndRender();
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
```

Replace `pages/index/index.wxml` with:

```xml
<view class="page">
  <view style="height: {{statusBarHeight}}px"></view>
  <view class="app-head">
    <view class="brand"><text class="brand-mark">✓</text><text>到岗记</text></view>
    <button class="settings-button" bindtap="openSettings" aria-label="设置">⚙</button>
  </view>

  <view wx:if="{{storageError}}" class="error-card">{{storageError}}</view>

  <block wx:else>
    <view class="reminder"><view class="reminder-dot"></view><text>{{reminderText}}</text></view>

    <view class="hero">
      <text class="hero-label">本月还需到岗</text>
      <view class="hero-number"><text>{{stats.remainingToOffice}}</text><text class="hero-unit">天</text></view>
      <text class="hero-caption">本月目标 {{stats.target}} 天 · 已记录到岗 {{stats.officeDays}} 天</text>
      <view class="progress"><view class="progress-fill" style="width: {{stats.progressPercent}}%"></view></view>
    </view>

    <view class="mini-stats">
      <view class="mini-card"><text>本月 WFH</text><view><text class="mini-number">{{stats.wfhDays}}</text><text class="mini-unit">天</text></view></view>
      <view class="mini-card"><text>本月请假</text><view><text class="mini-number">{{stats.leaveDays}}</text><text class="mini-unit">天</text></view></view>
    </view>

    <view class="month-card">
      <view class="month-head">
        <text class="month-title">{{title}}</text>
        <view class="month-actions">
          <button class="month-arrow" disabled="{{!canGoPrevious}}" bindtap="previousMonth">‹</button>
          <text>2026</text>
          <button class="month-arrow" disabled="{{!canGoNext}}" bindtap="nextMonth">›</button>
        </view>
      </view>

      <view class="audit">
        <view class="audit-item"><text>本月工作日<text class="audit-note">按日历计算</text></text><view><text class="audit-number">{{stats.baseWorkingDays}}</text><text class="audit-unit">天</text></view></view>
        <view class="audit-item"><text>剩余工作日<text class="audit-note">明天起 · 扣后续请假</text></text><view><text class="audit-number">{{stats.remainingWorkdays}}</text><text class="audit-unit">天</text></view></view>
      </view>

      <view class="weekdays"><text wx:for="{{weekdays}}" wx:key="*this">{{item}}</text></view>
      <view class="grid">
        <block wx:for="{{cells}}" wx:key="key">
          <view wx:if="{{item.kind === 'empty'}}" class="empty-cell"></view>
          <view
            wx:else
            class="day {{item.isWorkday ? 'workday' : 'rest'}} status-{{item.status}} {{item.isToday ? 'today' : ''}}"
            data-date="{{item.dateKey}}"
            bindtap="onDayTap"
            aria-label="{{item.dateKey}} {{item.statusLabel || (item.isWorkday ? '未记录' : '休息')}}"
          >
            <text class="day-number">{{item.day}}</text>
            <text class="day-status">{{item.isWorkday ? item.statusLabel : '休'}}</text>
          </view>
        </block>
      </view>

      <view class="legend">
        <view class="legend-item"><view class="legend-dot office-dot"></view><text>到岗</text></view>
        <view class="legend-item"><view class="legend-dot wfh-dot"></view><text>WFH</text></view>
        <view class="legend-item"><view class="legend-dot leave-dot"></view><text>请假</text></view>
      </view>
    </view>
  </block>
</view>
```

Create `pages/index/index.wxss` using the confirmed visual direction:

```css
.page { min-height: 100vh; padding: 0 32rpx 56rpx; box-sizing: border-box; }
.app-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 26rpx; }
.brand { display: flex; align-items: center; gap: 18rpx; font-size: 32rpx; font-weight: 700; }
.brand-mark { display: grid; width: 62rpx; height: 62rpx; place-items: center; border-radius: 20rpx; background: #183b62; color: #fff; font-size: 30rpx; }
.settings-button { width: 62rpx; height: 62rpx; padding: 0; border-radius: 50%; background: #e7e9ee; color: #5d6a7e; line-height: 62rpx; }
.reminder { display: flex; align-items: center; gap: 16rpx; min-height: 72rpx; margin-bottom: 22rpx; padding: 14rpx 24rpx; box-sizing: border-box; border-radius: 22rpx; background: #eef1f5; color: #536178; font-size: 24rpx; }
.reminder-dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: #b36b16; }
.hero { padding: 42rpx 40rpx 34rpx; border-radius: 40rpx; background: #183b62; color: #fff; box-shadow: 0 24rpx 48rpx rgba(24,59,98,.18); }
.hero-label { color: rgba(255,255,255,.68); font-size: 24rpx; }
.hero-number { display: flex; align-items: baseline; margin: 10rpx 0; }
.hero-number > text:first-child { font-size: 116rpx; font-weight: 700; line-height: 1; }
.hero-unit { margin-left: 10rpx; font-size: 32rpx; }
.hero-caption { color: rgba(255,255,255,.72); font-size: 24rpx; }
.progress { height: 12rpx; margin-top: 30rpx; overflow: hidden; border-radius: 999rpx; background: rgba(255,255,255,.15); }
.progress-fill { height: 100%; border-radius: inherit; background: #8de5ca; }
.mini-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 18rpx; margin-top: 20rpx; }
.mini-card { padding: 22rpx 26rpx; border-radius: 28rpx; background: #fff; color: #718096; font-size: 22rpx; }
.mini-number { color: #17243d; font-size: 40rpx; font-weight: 700; }
.mini-unit { margin-left: 8rpx; color: #718096; font-size: 22rpx; }
.month-card { margin-top: 20rpx; padding: 30rpx 18rpx; border-radius: 34rpx; background: #fff; }
.month-head { display: flex; align-items: center; justify-content: space-between; padding: 0 10rpx 22rpx; }
.month-title { font-size: 32rpx; font-weight: 700; }
.month-actions { display: flex; align-items: center; gap: 14rpx; color: #8a96a8; font-size: 22rpx; }
.month-arrow { width: 48rpx; height: 48rpx; padding: 0; border-radius: 50%; background: #f4f5f7; color: #6f7b8c; line-height: 48rpx; }
.audit { display: grid; grid-template-columns: 1fr 1fr; margin-bottom: 20rpx; padding: 18rpx 0; border-top: 1rpx solid #e8e9ed; border-bottom: 1rpx solid #e8e9ed; }
.audit-item { display: flex; align-items: center; justify-content: space-between; padding: 0 16rpx; color: #68768a; font-size: 20rpx; }
.audit-item + .audit-item { border-left: 1rpx solid #e8e9ed; }
.audit-note { display: block; margin-top: 4rpx; color: #a0a8b4; font-size: 16rpx; }
.audit-number { color: #17243d; font-size: 40rpx; font-weight: 700; }
.audit-unit { margin-left: 4rpx; color: #718096; font-size: 18rpx; }
.weekdays, .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8rpx; }
.weekdays text { padding: 8rpx 0 12rpx; color: #8a96a8; text-align: center; font-size: 20rpx; }
.empty-cell, .day { min-width: 0; height: 112rpx; border-radius: 18rpx; }
.day { display: flex; flex-direction: column; align-items: center; justify-content: center; background: #f8f9fa; }
.day:active { opacity: .72; }
.day-number { font-size: 28rpx; font-weight: 650; }
.day-status { min-height: 18rpx; margin-top: 8rpx; color: #a0a9b7; font-size: 16rpx; }
.day.rest { background: transparent; color: #b4bbc6; }
.day.today { box-shadow: inset 0 0 0 2rpx #183b62; }
.status-office { background: #e8f6f1; color: #176550; }
.status-office .day-status { color: #238b71; }
.status-wfh { background: #e9f0f7; color: #214f7a; }
.status-wfh .day-status { color: #183b62; }
.status-leave { background: #fbecee; color: #963b47; }
.status-leave .day-status { color: #b44d59; }
.legend { display: flex; justify-content: center; gap: 22rpx; margin-top: 22rpx; color: #7d8898; font-size: 18rpx; }
.legend-item { display: flex; align-items: center; gap: 8rpx; }
.legend-dot { width: 12rpx; height: 12rpx; border-radius: 50%; }
.office-dot { background: #238b71; }
.wfh-dot { background: #183b62; }
.leave-dot { background: #b44d59; }
.error-card { padding: 28rpx; border-radius: 24rpx; background: #fbecee; color: #963b47; font-size: 24rpx; }
```

Create `pages/index/index.json`:

```json
{
  "navigationStyle": "custom"
}
```

- [ ] **Step 5: Run all automated tests**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

Expected: all tests pass.

- [ ] **Step 6: Perform the month-page interaction check**

In WeChat Developer Tools:

1. Open November 2026. Confirm 21 workdays and 19 remaining workdays when today is 2026-11-04.
2. Tap 2, 3, 4 repeatedly. Confirm four taps cycle to `未记录`.
3. Set 5 to leave and confirm remaining workdays becomes 18.
4. Confirm 7 and 8 are non-clickable and show `休`.
5. Set this month's office ratio to 50%, reopen the page, and confirm target becomes 11.

Expected: all five checks succeed.

- [ ] **Step 7: Commit when Git is available**

```powershell
git add utils/month-view.js tests/month-view.test.js pages/index
git commit -m "feat: add interactive attendance calendar"
```

---

### Task 6: 今日首次提醒、设置联动与月历边界

**Files:**

- Modify: `utils/reminder.js`
- Modify: `tests/reminder.test.js`
- Modify: `pages/index/index.js`
- Modify: `pages/settings/settings.js`

**Interfaces:**

- Consumes: storage state from Task 3.
- Produces: `claimDailyReminder({lastReminderDate, todayKey}): {shouldRemind:boolean, nextReminderDate:string}`.

- [ ] **Step 1: Write failing reminder-claim tests**

Append to `tests/reminder.test.js`:

```js
const { claimDailyReminder } = require('../utils/reminder');

test('claims only the first visit on a date', () => {
  assert.deepEqual(
    claimDailyReminder({ lastReminderDate: '', todayKey: '2026-11-04' }),
    { shouldRemind: true, nextReminderDate: '2026-11-04' }
  );
  assert.deepEqual(
    claimDailyReminder({ lastReminderDate: '2026-11-04', todayKey: '2026-11-04' }),
    { shouldRemind: false, nextReminderDate: '2026-11-04' }
  );
  assert.deepEqual(
    claimDailyReminder({ lastReminderDate: '2026-11-03', todayKey: '2026-11-04' }),
    { shouldRemind: true, nextReminderDate: '2026-11-04' }
  );
});
```

- [ ] **Step 2: Run the reminder test and verify one failure**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/reminder.test.js
```

Expected: FAIL because `claimDailyReminder` is undefined.

- [ ] **Step 3: Implement the reminder claim**

Add to `utils/reminder.js`:

```js
function claimDailyReminder({ lastReminderDate, todayKey }) {
  const shouldRemind = lastReminderDate !== todayKey;
  return {
    shouldRemind,
    nextReminderDate: shouldRemind ? todayKey : lastReminderDate
  };
}

module.exports = { claimDailyReminder, getReminderText };
```

Replace the previous `module.exports` line from Task 3 so only the final export remains.

- [ ] **Step 4: Wire the first-visit reminder**

In `pages/index/index.js`, require `claimDailyReminder`, import it:

```js
const { claimDailyReminder, getReminderText } = require('../../utils/reminder');
```

Update `onShow`:

```js
onShow() {
  this.loadAndRender();
  if (!this.state || this.state.settings.lastReminderDate === this.todayKey) return;
  const claim = claimDailyReminder({
    lastReminderDate: this.state.settings.lastReminderDate,
    todayKey: this.todayKey
  });
  if (!claim.shouldRemind) return;
  this.state.settings.lastReminderDate = claim.nextReminderDate;
  createStore().save(this.state);
  wx.showToast({ title: '今日出勤提醒', icon: 'none' });
}
```

- [ ] **Step 5: Refresh data after settings changes**

In `pages/settings/settings.js`, before `wx.navigateBack()` inside `saveRatio`, add:

```js
const pages = getCurrentPages();
const previousPage = pages[pages.length - 2];
if (previousPage && previousPage.route === 'pages/index/index') previousPage.loadAndRender();
```

- [ ] **Step 6: Verify reminder and settings behavior**

In WeChat Developer Tools:

1. Clear local storage and open the app. Confirm one toast appears.
2. Navigate away and back to index on the same day. Confirm no second toast.
3. Save a different ratio. Confirm the calendar target updates immediately.
4. Navigate from January backward and from December forward. Confirm arrows are disabled and the selected month does not change.

Expected: all four checks succeed.

- [ ] **Step 7: Run all tests**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

Expected: all tests pass.

- [ ] **Step 8: Commit when Git is available**

```powershell
git add utils/reminder.js tests/reminder.test.js pages/index/index.js pages/settings/settings.js
git commit -m "feat: add daily reminder and settings refresh"
```

---

### Task 7: 文档、边界审查与最终验收

**Files:**

- Create: `README.md`
- Create: `tests/integration.test.js`
- Modify: files found by final integration review only when a test proves a defect.

**Interfaces:**

- Consumes: all modules and pages completed in Tasks 1–6.
- Produces: reproducible local test instructions, runnable trial instructions, and final evidence.

- [ ] **Step 1: Write the integration test**

Create `tests/integration.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateMonth } = require('../utils/attendance');

test('November 2026 example stays coherent across all metrics', () => {
  const records = {
    '2026-11-02': 'office',
    '2026-11-03': 'wfh',
    '2026-11-04': 'leave',
    '2026-11-05': 'leave',
    '2026-11-06': 'office'
  };
  const stats = calculateMonth({
    year: 2026,
    month: 11,
    todayKey: '2026-11-04',
    records,
    ratio: 30
  });

  assert.equal(stats.baseWorkingDays, 21);
  assert.equal(stats.leaveDays, 2);
  assert.equal(stats.adjustedWorkingDays, 19);
  assert.equal(stats.target, 6);
  assert.equal(stats.officeDays, 2);
  assert.equal(stats.wfhDays, 1);
  assert.equal(stats.remainingToOffice, 4);
  assert.equal(stats.remainingWorkdays, 17);
});
```

- [ ] **Step 2: Run the complete automated suite**

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

Expected: every test file passes with zero failures.

- [ ] **Step 3: Write local run instructions**

Create `README.md`:

```markdown
# 到岗记

个人使用的 WFH、到岗和请假月历微信小程序试用版。所有记录只保存在当前微信本地环境。

## 运行

1. 安装微信开发者工具。
2. 导入当前目录，AppID 使用测试号。
3. 编译并打开 `pages/index/index`。
4. 使用 2026 年月份的日期进行记录和核对。

## 测试

当前 Codex 环境可使用：

```powershell
& $env:CODEX_MCP_NODE_PATH --test tests/*.test.js
```

如果系统中已有 Node.js，也可以运行：

```powershell
node --test tests/*.test.js
```

## 计算口径

目标天数 = `ceil((本月工作日 - 本月请假) × 到岗比例)`，结果最低为 0。周末永远不是工作日。普通法定节假日只休法定当天，春节使用 2026 年完整官方假期。

## 数据说明

卸载小程序、清理微信数据或更换设备后，本地记录无法恢复。本试用版不上传、不联网、不提供云备份。
```

- [ ] **Step 4: Perform the final WeChat Developer Tools checklist**

1. Open January through December 2026 and confirm every month renders 7 calendar columns without horizontal scrolling.
2. Confirm 2026-02-16 through 2026-02-20 and 2026-02-23 cannot be recorded.
3. Confirm 2026-04-06 and 2026-10-05 can be recorded as workdays.
4. Confirm every date cycles through four states and the final tap deletes the record.
5. Close and reopen the project; confirm records and ratio remain.
6. Delete local storage and reopen; confirm the default 30% ratio returns.
7. Resize the device preview to a narrow phone and confirm the remaining-office number and calendar grid stay visible.

Expected: all seven checks succeed.

- [ ] **Step 5: Run a final requirement audit**

Read the spec, then check each item against code and manual evidence:

- 2026-only date boundaries
- weekend and holiday blocking
- Spring and ordinary holiday differences
- 30% default and configurable ratio
- target rounding
- leave-driven recalc
- future-leave-only remaining workday subtraction
- four-state cycle
- first-open daily reminder
- local-only storage and warning
- WorkBuddy/primary-agent review evidence

If any item lacks evidence, fix it and rerun the narrowest relevant test before claiming completion.

- [ ] **Step 6: Commit when Git is available**

```powershell
git add README.md tests/integration.test.js
git commit -m "docs: add local run and verification guide"
```
