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
  const state = {
    schemaVersion: 1,
    records: {},
    settings: { targetRatio: 30 }
  };
  adapter.set(state);
  assert.equal(storage.raw().has('attendance-helper:v1'), true);
  assert.deepEqual(JSON.parse(adapter.get()), state);
});

test('browser adapter returns empty string when no data exists', () => {
  assert.equal(createBrowserAdapter(memoryStorage()).get(), '');
});
