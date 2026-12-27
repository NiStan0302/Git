const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildWeb } = require('../scripts/build-web');

test('web build contains runtime assets and excludes miniprogram files', (t) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'attendance-web-'));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  buildWeb({
    projectRoot: path.join(__dirname, '..'),
    outDir
  });

  for (const file of [
    'index.html',
    'service-worker.js',
    'web/app.js',
    'web/manifest.webmanifest',
    'web/icons/attendance.svg',
    'config/holidays-2026.js',
    'config/holidays-2027.js',
    'utils/calendar.js',
    'utils/backup.js'
  ]) {
    assert.equal(fs.existsSync(path.join(outDir, file)), true, file);
  }
  assert.equal(fs.existsSync(path.join(outDir, 'pages')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'tests')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'docs')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'app.json')), false);
});
