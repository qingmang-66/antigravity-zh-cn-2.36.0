const { execFileSync } = require('node:child_process');

function isAntigravityRunning() {
  try {
    const output = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    return /antigravity\.exe/i.test(output);
  } catch {
    return false;
  }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function stopAntigravity() {
  if (!isAntigravityRunning()) return;
  try {
    execFileSync('taskkill', ['/IM', 'Antigravity.exe'], { stdio: 'ignore' });
  } catch {}
  for (let i = 0; i < 20 && isAntigravityRunning(); i++) sleep(250);
  if (isAntigravityRunning()) {
    throw new Error('Antigravity did not exit gracefully; save your work and close it manually before retrying');
  }
}

module.exports = { isAntigravityRunning, stopAntigravity };
