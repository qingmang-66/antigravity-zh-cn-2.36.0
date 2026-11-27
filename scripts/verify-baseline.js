const fs = require('node:fs');
const path = require('node:path');
const { readAsarTextFile, sha256File } = require('../src/asar-utils');
const baseline = require('../src/config');

function verifyBaseline(archivePath, expected = baseline) {
  if (!fs.existsSync(archivePath)) throw new Error(`ASAR not found: ${archivePath}`);
  const stat = fs.statSync(archivePath);
  const hash = sha256File(archivePath);
  const version = JSON.parse(readAsarTextFile(archivePath, 'package.json')).version;
  if (stat.size !== expected.size) throw new Error(`Baseline size mismatch: ${stat.size} !== ${expected.size}`);
  if (hash !== expected.sha256) throw new Error(`Baseline SHA-256 mismatch: ${hash}`);
  if (version !== expected.version) throw new Error(`Baseline version mismatch: ${version} !== ${expected.version}`);
  return { version, size: stat.size, sha256: hash };
}

if (require.main === module) {
  const archivePath = process.argv[2] || path.join(baseline.defaultInstallDir, 'resources', 'app.asar');
  console.log(JSON.stringify(verifyBaseline(archivePath), null, 2));
}

module.exports = { verifyBaseline };
