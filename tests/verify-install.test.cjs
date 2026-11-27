const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { verifyInstallation } = require('../scripts/verify-install');

test('accepts a candidate with the localization signature', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-verify-test-'));
  const asar = path.join(dir, 'app.asar');
  createAsarFixture(asar, {
    'package.json': '{"version":"2.36.0"}',
    'dist/preload.js': '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */\n'
  });
  const result = verifyInstallation(asar);
  assert.equal(result.version, '2.36.0');
  assert.equal(result.localized, true);
});
