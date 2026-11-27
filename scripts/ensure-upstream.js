const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const manifest = require('../upstream-assets.json');

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function ensureUpstream({ force = false } = {}) {
  const results = [];
  for (const asset of manifest.assets) {
    const target = path.resolve(__dirname, '..', ...asset.path.split('/'));
    if (!force && fs.existsSync(target) && sha256(fs.readFileSync(target)) === asset.sha256) {
      results.push({ path: asset.path, status: 'verified' });
      continue;
    }
    if (!force && fs.existsSync(target)) {
      throw new Error(`Upstream asset hash mismatch: ${asset.path}`);
    }
    const response = await fetch(asset.url, {
      headers: { 'User-Agent': 'antigravity-zh-cn-2.36.0' },
      signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) throw new Error(`Failed to fetch ${asset.path}: HTTP ${response.status}`);
    let text = await response.text();
    for (const [from, to] of asset.replacements || []) {
      if (!text.includes(from)) throw new Error(`Expected upstream patch anchor missing: ${asset.path}`);
      text = text.split(from).join(to);
    }
    const buffer = Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'utf8');
    if (sha256(buffer) !== asset.sha256) throw new Error(`Upstream asset SHA-256 mismatch: ${asset.path}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buffer);
    results.push({ path: asset.path, status: force ? 'updated' : 'downloaded' });
  }
  return results;
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  ensureUpstream({ force })
    .then(results => console.log(JSON.stringify(results, null, 2)))
    .catch(error => {
      console.error(error.message);
      process.exit(1);
    });
}

module.exports = { ensureUpstream };
