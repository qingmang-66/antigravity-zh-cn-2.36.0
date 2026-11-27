const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { buildCandidate } = require('../scripts/build-candidate');
const { readAsarTextFile } = require('../src/asar-utils');

test('builds a localized candidate without changing the source', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-candidate-test-'));
  const source = path.join(dir, 'source.asar');
  const output = path.join(dir, 'candidate.asar');
  createAsarFixture(source, {
    'package.json': '{"version":"2.36.0"}',
    'dist/preload.js': '"use strict";\n'
  });
  const before = fs.readFileSync(source);
  const result = await buildCandidate({ sourcePath: source, outputPath: output, workDir: path.join(dir, 'work') });
  assert.ok(fs.existsSync(output));
  assert.ok(fs.readFileSync(source).equals(before));
  assert.equal(JSON.parse(readAsarTextFile(output, 'package.json')).version, '2.36.0');
  assert.match(readAsarTextFile(output, 'dist/preload.js'), /ANTIGRAVITY CHINESE LOCALIZATION START/);
  assert.ok(result.modifiedFiles.includes('dist/preload.js'));
});
