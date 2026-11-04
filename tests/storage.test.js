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

test('invalid saved records are rejected while raw storage is preserved', () => {
  const adapter = memoryAdapter(JSON.stringify({
    schemaVersion: 1,
    records: { '2026-11-07': 'office' },
    settings: { targetRatio: 30, lastReminderDate: '' }
  }));
  const result = createStore(adapter).load();
  assert.equal(result.ok, false);
  assert.match(result.error, /本地数据无法读取/);
  assert.equal(JSON.parse(adapter.raw()).records['2026-11-07'], 'office');
});
