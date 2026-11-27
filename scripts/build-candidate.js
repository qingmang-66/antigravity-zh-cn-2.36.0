const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { patchAsarArchive, validateAsarCandidate } = require('../src/asar_patcher');
const { ensureUpstream } = require('./ensure-upstream');
const { signatureStart, signatureEnd, version } = require('../src/config');
const { readAsarTextFile } = require('../src/asar-utils');

async function buildCandidate({ sourcePath, outputPath, workDir }) {
  await ensureUpstream();
  const { generateJs } = require('../vendor/localization_engine');
  const {
    patchPreloadJs,
    patchUtilsJs,
    patchMenuJs,
    patchTrayJs,
    patchLoadingOverlayJs,
    patchUpdaterJs,
    patchMainProcessModule,
    MAIN_PROCESS_PATCH_TARGETS
  } = require('../src/main_patches');
  fs.mkdirSync(workDir, { recursive: true });
  const sourceCopy = path.join(workDir, 'source.asar');
  fs.copyFileSync(sourcePath, sourceCopy);

  const translationJs = generateJs();
  const modifiers = new Map([
    ['dist/preload.js', text => patchPreloadJs(text, translationJs, signatureStart, signatureEnd)],
    ['dist/utils.js', text => patchUtilsJs(text, signatureStart, signatureEnd)],
    ['dist/menu.js', text => patchMenuJs(text, false)],
    ['dist/tray.js', text => patchTrayJs(text, false)],
    ['dist/loadingOverlay.js', text => patchLoadingOverlayJs(text, false)],
    ['dist/updater.js', text => patchUpdaterJs(text, false)],
    ...MAIN_PROCESS_PATCH_TARGETS.map(relative => [relative, text => patchMainProcessModule(relative, text, false)])
  ]);

  const modified = patchAsarArchive(sourceCopy, outputPath, modifiers);
  validateAsarCandidate(sourceCopy, outputPath, signatureStart);
  if (!modified.has('dist/preload.js')) throw new Error('Missing dist/preload.js');

  for (const [relative, body] of modified) {
    const checkFile = path.join(workDir, relative.replaceAll('/', '__') + '.js');
    fs.writeFileSync(checkFile, body);
    execFileSync(process.execPath, ['--check', checkFile], { stdio: 'pipe' });
  }

  const candidateVersion = JSON.parse(readAsarTextFile(outputPath, 'package.json')).version;
  if (candidateVersion !== version) throw new Error(`Candidate version changed: ${candidateVersion}`);

  return {
    outputPath,
    modifiedFiles: [...modified.keys()],
    manifest: { version: candidateVersion, modifiedFiles: [...modified.keys()] }
  };
}

if (require.main === module) {
  const sourcePath = process.argv[2];
  const outputPath = process.argv[3];
  if (!sourcePath || !outputPath) throw new Error('Usage: node scripts/build-candidate.js <source.asar> <candidate.asar>');
  buildCandidate({
    sourcePath,
    outputPath,
    workDir: path.join(path.dirname(outputPath), 'work')
  }).then(result => console.log(JSON.stringify(result.manifest, null, 2))).catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { buildCandidate };
