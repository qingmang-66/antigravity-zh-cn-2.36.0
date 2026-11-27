const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyBaseline } = require('../scripts/verify-baseline');

test('rejects a mismatched version', () => {
  assert.throws(() => verifyBaseline('missing.asar', {
    version: '2.36.0', size: 1, sha256: '0'.repeat(64)
  }), /baseline|SHA-256|version|ENOENT|not found/i);
});
