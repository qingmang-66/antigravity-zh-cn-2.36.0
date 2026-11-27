const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const roots = ['src', 'scripts', 'vendor', 'tests'];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(?:js|cjs)$/.test(entry.name)) {
      execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
    }
  }
}

for (const root of roots) walk(root);
console.log('Syntax checks passed');
