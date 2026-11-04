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
  const firstDayIndex = view.cells.findIndex((cell) => cell.kind === 'day');
  assert.equal(firstDayIndex, 0);
  assert.equal(view.cells[firstDayIndex].dateKey, '2026-11-01');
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
