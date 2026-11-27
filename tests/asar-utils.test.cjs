const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { readAsarTextFile } = require('../src/asar-utils');

test('reads package.json from an ASAR fixture', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-asar-test-'));
  const asar = path.join(dir, 'app.asar');
  createAsarFixture(asar, { 'package.json': '{"version":"2.36.0"}' });
  assert.equal(JSON.parse(readAsarTextFile(asar, 'package.json')).version, '2.36.0');
});
