const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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
      addEventListener(type, handler) {
        handlers[type] = handler;
      },
      skipWaiting() {},
      clients: { claim: async () => {} }
    },
    caches: {
      open: async () => ({
        addAll: async (values) => {
          precached = values;
        }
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
    './web/backup-flow.js',
    './utils/calendar.js',
    './config/holidays.js'
  ]) {
    assert.equal(precached.includes(asset), true, `${asset} must be precached`);
  }
});
