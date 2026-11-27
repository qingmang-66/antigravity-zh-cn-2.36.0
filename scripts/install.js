const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { verifyBaseline } = require('./verify-baseline');
const { buildCandidate } = require('./build-candidate');
const { readAsarTextFile, sha256File } = require('../src/asar-utils');
const { defaultInstallDir, signatureStart, version } = require('../src/config');
const { isAntigravityRunning, stopAntigravity } = require('../src/process');

function replaceWithRollback(livePath, candidatePath, afterReplace) {
  const previous = `${livePath}.previous-${Date.now()}`;
  fs.renameSync(livePath, previous);
  try {
    fs.renameSync(candidatePath, livePath);
    afterReplace?.();
  } catch (error) {
    if (fs.existsSync(livePath)) fs.renameSync(livePath, `${livePath}.failed-${Date.now()}`);
    fs.renameSync(previous, livePath);
    throw error;
  }
}

function assertInstalledArchive(archivePath) {
  const installedVersion = JSON.parse(readAsarTextFile(archivePath, 'package.json')).version;
  const preload = readAsarTextFile(archivePath, 'dist/preload.js');
  if (installedVersion !== version) throw new Error(`Installed version mismatch: ${installedVersion}`);
  if (!preload.includes(signatureStart)) throw new Error('Localization signature missing after install');
}

function restartAntigravity(installDir) {
  try {
    const child = spawn(path.join(installDir, 'Antigravity.exe'), [], {
      detached: true,
      stdio: 'ignore'
    });
    child.unref();
    return { restarted: true };
  } catch (error) {
    return { restarted: false, restartError: error.message };
  }
}

async function installLocalization({ installDir = defaultInstallDir, backupRoot, yes = false } = {}) {
  if (!yes) throw new Error('Refusing to install without --yes');
  const resources = path.join(installDir, 'resources');
  const live = path.join(resources, 'app.asar');
  const backup = path.join(resources, 'app.asar.bak');
  const baseline = verifyBaseline(live);
  if (fs.existsSync(backup)) throw new Error('app.asar.bak already exists; restore or inspect it manually');

  const stamp = new Date().toISOString().replaceAll(':', '-');
  const root = backupRoot || path.resolve(__dirname, '..', 'backups', stamp);
  fs.mkdirSync(root, { recursive: true });
  const candidate = path.join(root, 'candidate.asar');
  buildCandidate({ sourcePath: live, outputPath: candidate, workDir: path.join(root, 'work') });

  const externalBackup = path.join(root, 'app.asar');
  fs.copyFileSync(live, externalBackup);
  fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify({
    baseline,
    externalBackup,
    candidate,
    upstreamCommit: '8ee9617838e7512acb915af06eb30fde5ee321a8'
  }, null, 2));

  const wasRunning = isAntigravityRunning();
  if (wasRunning) {
    console.log('Antigravity is running; save your work. Closing it now...');
    stopAntigravity();
  }

  const afterStop = verifyBaseline(live);
  if (afterStop.sha256 !== baseline.sha256) throw new Error('Client changed while stopping; refusing to install');
  fs.copyFileSync(live, backup);

  const staged = path.join(resources, `app.asar.stage-${Date.now()}`);
  fs.copyFileSync(candidate, staged);
  if (sha256File(staged) !== sha256File(candidate)) throw new Error('Staged candidate hash mismatch');

  replaceWithRollback(live, staged, () => assertInstalledArchive(live));
  const restart = wasRunning ? restartAntigravity(installDir) : { restarted: false };
  return { baseline, backup, externalBackup, installed: true, ...restart };
}

function getOptionValue(name) {
  const index = process.argv.indexOf(name);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
  const prefixed = process.argv.find(arg => arg.startsWith(`${name}=`));
  return prefixed ? prefixed.slice(name.length + 1) : undefined;
}

if (require.main === module) {
  const yes = process.argv.includes('--yes');
  const installDir = getOptionValue('--install-dir') || defaultInstallDir;
  installLocalization({ installDir, yes })
    .then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(error => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { replaceWithRollback, installLocalization };
