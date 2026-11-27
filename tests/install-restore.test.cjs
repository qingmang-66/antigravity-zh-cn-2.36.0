const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { replaceWithRollback } = require('../scripts/install');
const { restoreLocalization } = require('../scripts/restore');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { sha256File } = require('../src/asar-utils');

test('replaces a file and restores it when commit fails', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-replace-test-'));
  const live = path.join(dir, 'app.asar');
  const candidate = path.join(dir, 'candidate.asar');
  fs.writeFileSync(live, 'original');
  fs.writeFileSync(candidate, 'candidate');
  assert.throws(() => replaceWithRollback(live, candidate, () => {
    throw new Error('commit failed');
  }), /commit failed/);
  assert.equal(fs.readFileSync(live, 'utf8'), 'original');
});

test('restores an ASAR backup byte-for-byte without touching real processes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-restore-test-'));
  const resources = path.join(dir, 'resources');
  fs.mkdirSync(resources, { recursive: true });
  const live = path.join(resources, 'app.asar');
  const backup = path.join(resources, 'app.asar.bak');
  createAsarFixture(backup, { 'package.json': '{"version":"2.36.0"}' });
  fs.writeFileSync(live, 'localized');
  const original = fs.readFileSync(backup);
  const expected = {
    version: '2.36.0',
    size: original.length,
    sha256: sha256File(backup)
  };
  const result = restoreLocalization({ installDir: dir, yes: true, expected, manageProcess: false });
  assert.equal(result.restored, true);
  assert.ok(fs.readFileSync(live).equals(original));
});
