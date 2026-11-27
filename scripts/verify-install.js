const path = require('node:path');
const { readAsarTextFile } = require('../src/asar-utils');
const { signatureStart, version, defaultInstallDir } = require('../src/config');

function verifyInstallation(archivePath) {
  const packageVersion = JSON.parse(readAsarTextFile(archivePath, 'package.json')).version;
  const preload = readAsarTextFile(archivePath, 'dist/preload.js');
  if (packageVersion !== version) throw new Error(`Installed version mismatch: ${packageVersion}`);
  if (!preload.includes(signatureStart)) throw new Error('Localization signature missing');
  return { version: packageVersion, localized: true, preloadBytes: Buffer.byteLength(preload) };
}

if (require.main === module) {
  const archivePath = process.argv[2] || path.join(defaultInstallDir, 'resources', 'app.asar');
  console.log(JSON.stringify(verifyInstallation(archivePath), null, 2));
}

module.exports = { verifyInstallation };
