const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { verifyBaseline } = require('./verify-baseline');
const { replaceWithRollback } = require('./install');
const config = require('../src/config');
const { defaultInstallDir } = config;
const { isAntigravityRunning, stopAntigravity } = require('../src/process');

function restoreLocalization({ installDir = defaultInstallDir, yes = false, expected = config, manageProcess = true } = {}) {
  if (!yes) throw new Error('Refusing to restore without --yes');
  const resources = path.join(installDir, 'resources');
  const live = path.join(resources, 'app.asar');
  const backup = path.join(resources, 'app.asar.bak');
  const baseline = verifyBaseline(backup, expected);
  const wasRunning = manageProcess && isAntigravityRunning();
  if (wasRunning) stopAntigravity();

  const candidate = path.join(resources, `app.asar.restore-${Date.now()}`);
  fs.copyFileSync(backup, candidate);
  replaceWithRollback(live, candidate);
  const restored = verifyBaseline(live, expected);

  let restarted = false;
  if (wasRunning) {
    try {
      const child = spawn(path.join(installDir, 'Antigravity.exe'), [], { detached: true, stdio: 'ignore' });
      child.unref();
      restarted = true;
    } catch {}
  }
  return { baseline, restored: restored.sha256 === baseline.sha256, restarted };
}

if (require.main === module) {
  const yes = process.argv.includes('--yes');
  const index = process.argv.indexOf('--install-dir');
  const installDir = index !== -1 && process.argv[index + 1]
    ? process.argv[index + 1]
    : defaultInstallDir;
  try {
    console.log(JSON.stringify(restoreLocalization({ installDir, yes }), null, 2));
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}

module.exports = { restoreLocalization };
