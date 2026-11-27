module.exports = Object.freeze({
  version: '2.36.0',
  size: 6729546,
  sha256: 'd2bc25eab00f2ff6f14395e45f13347eef605af5a63f28db7edbfd2ab42a7571',
  signatureStart: '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */',
  signatureEnd: '/* --- ANTIGRAVITY CHINESE LOCALIZATION END --- */',
  defaultInstallDir: process.env.ANTIGRAVITY_INSTALL_DIR ||
    require('node:path').join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity')
});
