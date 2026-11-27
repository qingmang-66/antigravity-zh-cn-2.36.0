# Antigravity 2.36.0 中文汉化与开源发布 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 安全汉化本机 Antigravity 2.36.0，并把可复现的方法与源码发布到 `qingmang-66/antigravity-zh-cn-2.36.0`。

**Architecture:** 固定 qqxpee/antigravity2-cn 提交 `8ee9617838e7512acb915af06eb30fde5ee321a8` 的核心源码与词典；本地脚本负责版本/哈希门槛、副本试打包、双备份、原子替换、回滚和验证。安装过程不调用上游缓存清理逻辑，不直接删除文件，不发布修改后的 ASAR 二进制。

**Tech Stack:** Node.js 22、原生 `node:test`、Git、GitHub MCP、Windows tasklist/taskkill、ASAR 二进制格式。

> **发布阶段补充（2026-11-28）：** 为避免通过发布工具上传八个大体积上游文件，最终仓库改为提交 `upstream-assets.json` 与 `scripts/ensure-upstream.js`，在首次测试或构建时从同一固定提交下载资产、应用导入路径补丁、归一化 CRLF 并校验 SHA-256。下文 Task 1 的复制命令是原始本地实施记录；最终发布以资产清单和运行时获取脚本为准。

**Spec:** `docs/superpowers/specs/2026-11-28-antigravity-zh-cn-design.md`

## Global Constraints

- 目标版本必须为 `2.36.0`，原始 ASAR 大小必须为 `6729546` 字节。
- 原始 ASAR SHA-256 必须为 `d2bc25eab00f2ff6f14395e45f13347eef605af5a63f28db7edbfd2ab42a7571`。
- 上游源码固定为 `8ee9617838e7512acb915af06eb30fde5ee321a8`，必须保留 MIT LICENSE 和来源说明。
- 禁止直接删除文件或目录；临时文件、缓存和旧包只能保留或改名隔离。
- 禁止发布修改后的 `app.asar`、用户配置、凭据、聊天内容或本机绝对路径。
- 所有候选包必须在副本上通过 ASAR 结构、修改白名单、版本保持和 JavaScript 语法校验后才能替换真实文件。
- 安装失败必须能够从 `app.asar.bak` 或外部备份恢复。
- 发布前必须运行测试并加载 `security-scan` 技能完成安全扫描。

---

### Task 1: 固定上游源码与法律文件

**Files:**
- Create: `vendor/localization_engine.js`
- Create: `vendor/dicts/*.json`
- Create: `vendor/dicts_tw/*.json`
- Create: `src/asar_patcher.js`
- Create: `src/main_patches.js`
- Create: `src/preload_runtime.js`
- Create: `LICENSE`
- Create: `NOTICE`
- Create: `.gitattributes`
- Modify: `package.json`

**Interfaces:**
- Consumes: 已克隆到 `audit/antigravity2-cn` 的上游仓库。
- Produces: `generateJs()`、`patchAsarArchive()`、`validateAsarCandidate()`、`patchPreloadJs()` 等上游接口，供 Task 3 调用。

- [ ] **Step 1: 验证上游提交**

Run:

```bash
git -C audit/antigravity2-cn rev-parse HEAD
```

Expected: `8ee9617838e7512acb915af06eb30fde5ee321a8`。

- [ ] **Step 2: 复制固定源码与词典**

Run:

```bash
mkdir -p antigravity-zh-cn-2.36.0/vendor antigravity-zh-cn-2.36.0/src
cp audit/antigravity2-cn/localization_engine.js antigravity-zh-cn-2.36.0/vendor/
cp -R audit/antigravity2-cn/dicts antigravity-zh-cn-2.36.0/vendor/
cp -R audit/antigravity2-cn/dicts_tw antigravity-zh-cn-2.36.0/vendor/
cp audit/antigravity2-cn/src/asar_patcher.js antigravity-zh-cn-2.36.0/src/
cp audit/antigravity2-cn/src/main_patches.js antigravity-zh-cn-2.36.0/src/
cp audit/antigravity2-cn/src/preload_runtime.js antigravity-zh-cn-2.36.0/src/
cp audit/antigravity2-cn/LICENSE antigravity-zh-cn-2.36.0/LICENSE
cp audit/antigravity2-cn/.gitattributes antigravity-zh-cn-2.36.0/.gitattributes
```

- [ ] **Step 3: 写入 NOTICE**

Create `NOTICE`:

```text
This project vendors code and dictionaries from:
https://github.com/qqxpee/antigravity2-cn
Upstream commit: 8ee9617838e7512acb915af06eb30fde5ee321a8
License: MIT

Local modifications are limited to repository layout, safety wrappers,
baseline verification, installation/restore scripts, tests and documentation.
The upstream copyright and license are preserved in LICENSE.
```

- [ ] **Step 4: 写入 package.json**

```json
{
  "name": "antigravity-zh-cn-2.36.0",
  "version": "1.0.0",
  "private": true,
  "description": "Safe, reproducible Simplified Chinese localization for Antigravity 2.36.0",
  "license": "MIT",
  "scripts": {
    "test": "node --test tests/*.test.cjs",
    "check": "node scripts/check-syntax.js"
  },
  "engines": {
    "node": ">=22.22.2"
  }
}
```

- [ ] **Step 5: 校验复制文件**

Run:

```bash
cmp audit/antigravity2-cn/localization_engine.js antigravity-zh-cn-2.36.0/vendor/localization_engine.js
cmp audit/antigravity2-cn/src/asar_patcher.js antigravity-zh-cn-2.36.0/src/asar_patcher.js
cmp audit/antigravity2-cn/src/main_patches.js antigravity-zh-cn-2.36.0/src/main_patches.js
```

Expected: 全部无输出，退出码为 0。

- [ ] **Step 6: 提交**

```bash
git add LICENSE NOTICE .gitattributes package.json vendor src
git commit -m "feat: vendor pinned upstream localization engine"
```

---

### Task 2: 基线校验与 ASAR 读取工具

**Files:**
- Create: `src/config.js`
- Create: `src/asar-utils.js`
- Create: `scripts/verify-baseline.js`
- Create: `tests/asar-utils.test.cjs`
- Create: `tests/verify-baseline.test.cjs`
- Create: `tests/helpers/asar-fixture.js`

**Interfaces:**
- Consumes: 原始 ASAR 文件。
- Produces: `EXPECTED_BASELINE`、`readAsarHeader()`、`readAsarTextFile()`、`verifyBaseline()`。

- [ ] **Step 1: 写失败测试**

Create `tests/asar-utils.test.cjs`:

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { readAsarTextFile } = require('../src/asar-utils');

test('reads package.json from an ASAR fixture', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-asar-test-'));
  const asar = path.join(dir, 'app.asar');
  createAsarFixture(asar, { 'package.json': '{"version":"2.36.0"}' });
  assert.equal(JSON.parse(readAsarTextFile(asar, 'package.json')).version, '2.36.0');
});
```

Create `tests/verify-baseline.test.cjs`:

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyBaseline } = require('../scripts/verify-baseline');

test('rejects a mismatched version', () => {
  assert.throws(() => verifyBaseline('missing.asar', {
    version: '2.36.0', size: 1, sha256: '0'.repeat(64)
  }), /baseline|SHA-256|version|ENOENT/i);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
```

Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现 fixture 与 ASAR 工具**

Create `tests/helpers/asar-fixture.js`:

```javascript
const fs = require('node:fs');

function createAsarFixture(filePath, files) {
  const tree = { files: {} };
  const chunks = [];
  let offset = 0;
  for (const [relative, content] of Object.entries(files)) {
    const parts = relative.split('/');
    let node = tree;
    for (const part of parts.slice(0, -1)) {
      node.files[part] ||= { files: {} };
      node = node.files[part];
    }
    const body = Buffer.from(content);
    node.files[parts.at(-1)] = { size: body.length, offset: String(offset) };
    chunks.push(body);
    offset += body.length;
  }
  const json = Buffer.from(JSON.stringify(tree));
  const aligned = Math.ceil(json.length / 4) * 4;
  const headerSize2 = 4 + aligned;
  const headerSize = 4 + headerSize2;
  const header = Buffer.alloc(16 + aligned);
  header.writeUInt32LE(4, 0);
  header.writeUInt32LE(headerSize, 4);
  header.writeUInt32LE(headerSize2, 8);
  header.writeUInt32LE(json.length, 12);
  json.copy(header, 16);
  fs.writeFileSync(filePath, Buffer.concat([header, ...chunks]));
}
module.exports = { createAsarFixture };
```

Create `src/config.js`:

```javascript
module.exports = Object.freeze({
  version: '2.36.0',
  size: 6729546,
  sha256: 'd2bc25eab00f2ff6f14395e45f13347eef605af5a63f28db7edbfd2ab42a7571',
  signatureStart: '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */',
  signatureEnd: '/* --- ANTIGRAVITY CHINESE LOCALIZATION END --- */',
  defaultInstallDir: process.env.ANTIGRAVITY_INSTALL_DIR ||
    require('node:path').join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity')
});
```

Create `src/asar-utils.js`:

```javascript
const fs = require('node:fs');
const crypto = require('node:crypto');

function readAsarHeader(archivePath) {
  const data = fs.readFileSync(archivePath);
  if (data.length < 16 || data.readUInt32LE(0) !== 4) throw new Error('Invalid ASAR header');
  const headerSize = data.readUInt32LE(4);
  const jsonSize = data.readUInt32LE(12);
  if (8 + headerSize > data.length || 16 + jsonSize > data.length) throw new Error('Truncated ASAR header');
  return { data, payloadStart: 8 + headerSize, header: JSON.parse(data.subarray(16, 16 + jsonSize).toString('utf8')) };
}

function readAsarTextFile(archivePath, relativePath) {
  const { data, payloadStart, header } = readAsarHeader(archivePath);
  let entry = header;
  for (const part of relativePath.split('/')) entry = entry.files?.[part];
  if (!entry || entry.files || entry.link || entry.unpacked) throw new Error(`ASAR file not found: ${relativePath}`);
  return data.subarray(payloadStart + Number(entry.offset), payloadStart + Number(entry.offset) + entry.size).toString('utf8');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

module.exports = { readAsarHeader, readAsarTextFile, sha256File };
```

Create `scripts/verify-baseline.js`:

```javascript
const fs = require('node:fs');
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
  const archivePath = process.argv[2] || require('node:path').join(baseline.defaultInstallDir, 'resources', 'app.asar');
  console.log(JSON.stringify(verifyBaseline(archivePath), null, 2));
}
module.exports = { verifyBaseline };
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npm test`
Expected: PASS。

- [ ] **Step 5: 对真实原始包执行基线校验**

Run:

```bash
node scripts/verify-baseline.js "$LOCALAPPDATA/Programs/antigravity/resources/app.asar"
```

Expected: 输出版本 `2.36.0`、大小 `6729546` 和既定 SHA-256。

- [ ] **Step 6: 提交**

```bash
git add src/config.js src/asar-utils.js scripts/verify-baseline.js tests
git commit -m "feat: enforce pinned Antigravity 2.36 baseline"
```

---

### Task 3: 隔离候选包构建与校验

**Files:**
- Create: `scripts/build-candidate.js`
- Create: `tests/build-candidate.test.cjs`

**Interfaces:**
- Consumes: `verifyBaseline()`、上游 `generateJs()`、`patchAsarArchive()`、`validateAsarCandidate()` 和补丁函数。
- Produces: `buildCandidate({ sourcePath, outputPath, workDir })`，返回 `{ outputPath, modifiedFiles, manifest }`。

- [ ] **Step 1: 写失败测试**

Create `tests/build-candidate.test.cjs`:

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { buildCandidate } = require('../scripts/build-candidate');
const { readAsarTextFile } = require('../src/asar-utils');

test('builds a localized candidate without changing the source', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-candidate-test-'));
  const source = path.join(dir, 'source.asar');
  const output = path.join(dir, 'candidate.asar');
  createAsarFixture(source, {
    'package.json': '{"version":"2.36.0"}',
    'dist/preload.js': '"use strict";\n'
  });
  const before = fs.readFileSync(source);
  const result = buildCandidate({ sourcePath: source, outputPath: output, workDir: path.join(dir, 'work') });
  assert.ok(fs.existsSync(output));
  assert.ok(fs.readFileSync(source).equals(before));
  assert.equal(JSON.parse(readAsarTextFile(output, 'package.json')).version, '2.36.0');
  assert.match(readAsarTextFile(output, 'dist/preload.js'), /ANTIGRAVITY CHINESE LOCALIZATION START/);
  assert.ok(result.modifiedFiles.includes('dist/preload.js'));
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
```

Expected: FAIL，`build-candidate.js` 不存在。

- [ ] **Step 3: 实现候选包构建器**

Create `scripts/build-candidate.js`：

```javascript
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { generateJs } = require('../vendor/localization_engine');
const { patchAsarArchive, validateAsarCandidate } = require('../src/asar_patcher');
const {
  patchPreloadJs, patchUtilsJs, patchMenuJs, patchTrayJs,
  patchLoadingOverlayJs, patchUpdaterJs, patchMainProcessModule,
  MAIN_PROCESS_PATCH_TARGETS
} = require('../src/main_patches');
const { signatureStart, signatureEnd, version } = require('../src/config');
const { readAsarTextFile } = require('../src/asar-utils');

function buildCandidate({ sourcePath, outputPath, workDir }) {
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
    ...MAIN_PROCESS_PATCH_TARGETS.map(rel => [rel, text => patchMainProcessModule(rel, text, false)])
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
  return { outputPath, modifiedFiles: [...modified.keys()], manifest: { version: candidateVersion, modifiedFiles: [...modified.keys()] } };
}

if (require.main === module) {
  const sourcePath = process.argv[2];
  const outputPath = process.argv[3];
  if (!sourcePath || !outputPath) throw new Error('Usage: node scripts/build-candidate.js <source.asar> <candidate.asar>');
  const result = buildCandidate({ sourcePath, outputPath, workDir: path.join(path.dirname(outputPath), 'work') });
  console.log(JSON.stringify(result.manifest, null, 2));
}
module.exports = { buildCandidate };
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
```

Expected: PASS。

- [ ] **Step 5: 对真实 ASAR 的副本执行隔离构建**

Run:

```bash
mkdir -p artifacts/candidate
cp "$LOCALAPPDATA/Programs/antigravity/resources/app.asar" artifacts/candidate/source.asar
node scripts/build-candidate.js artifacts/candidate/source.asar artifacts/candidate/app.asar
```

Expected: 候选包生成，版本保持 `2.36.0`，所有修改文件语法校验通过。真实 `app.asar` 不变。

- [ ] **Step 6: 提交**

```bash
git add scripts/build-candidate.js tests/build-candidate.test.cjs
git commit -m "feat: build and validate localized ASAR in isolation"
```

---

### Task 4: 安装、外部备份与还原

**Files:**
- Create: `src/process.js`
- Create: `scripts/install.js`
- Create: `scripts/restore.js`
- Create: `tests/install-restore.test.cjs`

**Interfaces:**
- Consumes: `verifyBaseline()`、`buildCandidate()`、`sha256File()`。
- Produces: `installLocalization()`、`restoreLocalization()`、`isAntigravityRunning()`、`stopAntigravity()`。

- [ ] **Step 1: 写失败测试**

Create `tests/install-restore.test.cjs`：

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { replaceWithRollback } = require('../scripts/install');

test('replaces a file and restores it when commit fails', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-replace-test-'));
  const live = path.join(dir, 'app.asar');
  const candidate = path.join(dir, 'candidate.asar');
  fs.writeFileSync(live, 'original');
  fs.writeFileSync(candidate, 'candidate');
  assert.throws(() => replaceWithRollback(live, candidate, () => { throw new Error('commit failed'); }), /commit failed/);
  assert.equal(fs.readFileSync(live, 'utf8'), 'original');
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
```

Expected: FAIL，`install.js` 不存在。

- [ ] **Step 3: 实现进程工具**

Create `src/process.js`：

```javascript
const { execFileSync } = require('node:child_process');

function isAntigravityRunning() {
  try {
    const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], { encoding: 'utf8' });
    return /antigravity\.exe/i.test(out);
  } catch { return false; }
}

function sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function stopAntigravity() {
  if (!isAntigravityRunning()) return;
  try { execFileSync('taskkill', ['/IM', 'Antigravity.exe'], { stdio: 'ignore' }); } catch {}
  for (let i = 0; i < 20 && isAntigravityRunning(); i++) sleep(250);
  if (isAntigravityRunning()) execFileSync('taskkill', ['/F', '/T', '/IM', 'Antigravity.exe'], { stdio: 'ignore' });
  for (let i = 0; i < 20 && isAntigravityRunning(); i++) sleep(250);
  if (isAntigravityRunning()) throw new Error('Antigravity process is still running');
}
module.exports = { isAntigravityRunning, stopAntigravity };
```

- [ ] **Step 4: 实现原子替换与安装**

Create `scripts/install.js`：

```javascript
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { verifyBaseline } = require('./verify-baseline');
const { buildCandidate } = require('./build-candidate');
const { sha256File } = require('../src/asar-utils');
const { defaultInstallDir } = require('../src/config');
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

async function installLocalization({ installDir = defaultInstallDir, backupRoot, yes = false } = {}) {
  if (!yes) throw new Error('Refusing to install without --yes');
  const resources = path.join(installDir, 'resources');
  const live = path.join(resources, 'app.asar');
  const backup = path.join(resources, 'app.asar.bak');
  const baseline = verifyBaseline(live);
  if (fs.existsSync(backup)) throw new Error('app.asar.bak already exists; restore or inspect it manually');
  const stamp = new Date().toISOString().replaceAll(':', '-');
  const root = backupRoot || path.join(process.cwd(), 'backups', stamp);
  fs.mkdirSync(root, { recursive: true });
  const candidate = path.join(root, 'candidate.asar');
  buildCandidate({ sourcePath: live, outputPath: candidate, workDir: path.join(root, 'work') });
  const externalBackup = path.join(root, 'app.asar');
  fs.copyFileSync(live, externalBackup);
  fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify({ baseline, externalBackup, candidate }, null, 2));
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
  replaceWithRollback(live, staged, () => {
    const hash = sha256File(live);
    if (!hash) throw new Error('Installed ASAR is unreadable');
  });
  if (wasRunning) spawn(path.join(installDir, 'Antigravity.exe'), [], { detached: true, stdio: 'ignore' }).unref();
  return { baseline, backup, externalBackup, installed: true };
}

if (require.main === module) {
  const yes = process.argv.includes('--yes');
  const installDir = process.argv.find((v, i) => process.argv[i - 1] === '--install-dir') || defaultInstallDir;
  installLocalization({ installDir, yes }).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error); process.exit(1); });
}
module.exports = { replaceWithRollback, installLocalization };
```

- [ ] **Step 5: 实现还原**

Create `scripts/restore.js`：

```javascript
const fs = require('node:fs');
const path = require('node:path');
const { verifyBaseline } = require('./verify-baseline');
const { replaceWithRollback } = require('./install');
const { defaultInstallDir } = require('../src/config');
const { isAntigravityRunning, stopAntigravity } = require('../src/process');

function restoreLocalization({ installDir = defaultInstallDir, yes = false } = {}) {
  if (!yes) throw new Error('Refusing to restore without --yes');
  const resources = path.join(installDir, 'resources');
  const live = path.join(resources, 'app.asar');
  const backup = path.join(resources, 'app.asar.bak');
  const baseline = verifyBaseline(backup);
  if (isAntigravityRunning()) stopAntigravity();
  const candidate = path.join(resources, `app.asar.restore-${Date.now()}`);
  fs.copyFileSync(backup, candidate);
  replaceWithRollback(live, candidate);
  return { baseline, restored: true };
}

if (require.main === module) {
  try { console.log(JSON.stringify(restoreLocalization({ yes: process.argv.includes('--yes') }), null, 2)); }
  catch (error) { console.error(error); process.exit(1); }
}
module.exports = { restoreLocalization };
```

- [ ] **Step 6: 运行测试确认通过**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
```

Expected: PASS，包括替换失败自动回滚测试。

- [ ] **Step 7: 在临时目录模拟完整安装/还原**

使用 fixture 生成 `resources/app.asar` 与假 `Antigravity.exe`，调用 `replaceWithRollback` 和 `restoreLocalization` 的核心路径，确认恢复后 SHA-256 与原始 fixture 一致。不得对真实客户端执行此步骤。

- [ ] **Step 8: 提交**

```bash
git add src/process.js scripts/install.js scripts/restore.js tests/install-restore.test.cjs
git commit -m "feat: add backup atomic install and rollback"
```

---

### Task 5: 安装后验证与语法检查

**Files:**
- Create: `scripts/verify-install.js`
- Create: `scripts/check-syntax.js`
- Create: `tests/verify-install.test.cjs`

**Interfaces:**
- Consumes: `readAsarTextFile()`、`signatureStart`、目标版本。
- Produces: `verifyInstallation()`，返回版本、汉化标记和关键补丁命中结果。

- [ ] **Step 1: 写失败测试**

Create `tests/verify-install.test.cjs`：

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAsarFixture } = require('./helpers/asar-fixture');
const { verifyInstallation } = require('../scripts/verify-install');

test('accepts a candidate with the localization signature', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-verify-test-'));
  const asar = path.join(dir, 'app.asar');
  createAsarFixture(asar, {
    'package.json': '{"version":"2.36.0"}',
    'dist/preload.js': '/* --- ANTIGRAVITY CHINESE LOCALIZATION START --- */\n'
  });
  const result = verifyInstallation(asar);
  assert.equal(result.version, '2.36.0');
  assert.equal(result.localized, true);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
```

Expected: FAIL。

- [ ] **Step 3: 实现验证脚本**

Create `scripts/verify-install.js`：

```javascript
const { readAsarTextFile } = require('../src/asar-utils');
const { signatureStart, version } = require('../src/config');

function verifyInstallation(archivePath) {
  const packageVersion = JSON.parse(readAsarTextFile(archivePath, 'package.json')).version;
  const preload = readAsarTextFile(archivePath, 'dist/preload.js');
  if (packageVersion !== version) throw new Error(`Installed version mismatch: ${packageVersion}`);
  if (!preload.includes(signatureStart)) throw new Error('Localization signature missing');
  return { version: packageVersion, localized: true, preloadBytes: Buffer.byteLength(preload) };
}

if (require.main === module) {
  const archivePath = process.argv[2] || require('node:path').join(require('../src/config').defaultInstallDir, 'resources', 'app.asar');
  console.log(JSON.stringify(verifyInstallation(archivePath), null, 2));
}
module.exports = { verifyInstallation };
```

Create `scripts/check-syntax.js`：

```javascript
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const roots = ['src', 'scripts', 'vendor', 'tests'];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(?:js|cjs)$/.test(entry.name)) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  }
}
for (const root of roots) walk(root);
console.log('Syntax checks passed');
```

- [ ] **Step 4: 运行测试与语法检查**

Run:

```bash
cd antigravity-zh-cn-2.36.0
npm test
npm run check
```

Expected: 全部 PASS。

- [ ] **Step 5: 对真实候选包执行验证**

Run:

```bash
node scripts/verify-install.js artifacts/candidate/app.asar
```

Expected: `localized: true`，版本 `2.36.0`。

- [ ] **Step 6: 提交**

```bash
git add scripts/verify-install.js scripts/check-syntax.js tests/verify-install.test.cjs
git commit -m "feat: verify localized ASAR and script syntax"
```

---

### Task 6: 文档、CI 与发布清单

**Files:**
- Create: `README.md`
- Create: `.github/workflows/tests.yml`
- Create: `.gitignore`
- Modify: `NOTICE`

**Interfaces:**
- Consumes: Task 1-5 的脚本与测试。
- Produces: 可供第三方复现的公开仓库内容。

- [ ] **Step 1: 写入 README**

README 必须包含：

- 支持范围：Windows 11 x64、Antigravity ASAR `2.36.0`、固定原始 SHA-256。
- 上游来源与固定提交。
- 安装命令：`node scripts/verify-baseline.js "%LOCALAPPDATA%/Programs/antigravity/resources/app.asar"`、`node scripts/build-candidate.js "%LOCALAPPDATA%/Programs/antigravity/resources/app.asar" artifacts/candidate/app.asar`、`node scripts/install.js --yes --install-dir "%LOCALAPPDATA%/Programs/antigravity"`。
- 还原命令：`node scripts/restore.js --yes --install-dir "%LOCALAPPDATA%/Programs/antigravity"`。
- 安全说明：不发布二进制、不直接删除文件、双备份、失败回滚。
- 已知限制：上游未正式声明支持 2.36.0，官方更新可能覆盖汉化。
- 法律声明：MIT，上游版权保留。

- [ ] **Step 2: 写入 GitHub Actions**

Create `.github/workflows/tests.yml`：

```yaml
name: Regression tests
on:
  push:
  pull_request:
permissions:
  contents: read
jobs:
  test:
    runs-on: windows-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: npm test
      - run: npm run check
```

- [ ] **Step 3: 写入忽略规则**

Create `.gitignore`：

```gitignore
node_modules/
artifacts/
backups/
*.asar
*.bak
*.previous-*
*.failed-*
*.restore-*
```

- [ ] **Step 4: 检查发布内容**

Run:

```bash
git status --short
git ls-files
```

Expected: 不包含 `*.asar`、`backups/`、`artifacts/`、本机绝对路径或凭据。

- [ ] **Step 5: 提交**

```bash
git add README.md .github/workflows/tests.yml .gitignore NOTICE
git commit -m "docs: add reproducible usage and CI workflow"
```

---

### Task 7: 实机汉化与回滚验证

**Files:**
- Modify: 本机 `%LOCALAPPDATA%\Programs\antigravity\resources\app.asar`（仅在全部前置校验通过后）
- Create: 本机 `app.asar.bak`
- Create: `backups/<时间戳>/app.asar` 与 `manifest.json`

**Interfaces:**
- Consumes: 原始 ASAR 与本机汉化结果。
- Produces: 已汉化的客户端与可回滚备份。

- [ ] **Step 1: 再次确认原始基线**

Run:

```bash
node scripts/verify-baseline.js "$LOCALAPPDATA/Programs/antigravity/resources/app.asar"
```

Expected: 原始 SHA-256 与安装前一致。

- [ ] **Step 2: 提醒用户保存工作**

明确告知：下一步会关闭 Antigravity 并替换 `app.asar`，已创建双备份，可一键还原。

- [ ] **Step 3: 执行安装**

Run:

```bash
node scripts/install.js --yes --install-dir "$LOCALAPPDATA/Programs/antigravity"
```

Expected: 候选包生成，版本保持 `2.36.0`，所有修改文件语法校验通过。真实 `app.asar` 不变。

- [ ] **Step 4: 验证安装结构**

Run:

```bash
node scripts/verify-install.js artifacts/candidate/app.asar
```

Expected: `localized: true`，版本 `2.36.0`。

- [ ] **Step 5: 实机 UI 检查**

使用 Computer Use 检查：

- 顶部菜单、设置页、主界面按钮与侧边栏为中文。
- 代码编辑器、终端和对话正文保持原内容。
- 打开退出确认或更新提示等原生弹窗，确认中文且按钮可用。

若出现白屏、崩溃或严重误翻译，立即执行 Step 6。

- [ ] **Step 6: 必要时回滚**

Run:

```bash
node scripts/restore.js --yes --install-dir "$LOCALAPPDATA/Programs/antigravity"
node scripts/verify-baseline.js "$LOCALAPPDATA/Programs/antigravity/resources/app.asar"
```

Expected: 原始 SHA-256 恢复到安装前一致。

- [ ] **Step 7: 记录结果**

在 `README.md` 的“本机验证记录”追加：日期、Windows 11、ASAR 2.36.0、安装/还原命令、UI 检查结果与已知漏译。不得写入用户聊天内容或凭据。

---

### Task 8: 安全扫描与 GitHub 发布

**Files:**
- Modify: GitHub 仓库 `qingmang-66/antigravity-zh-cn-2.36.0`
- Modify: `README.md`（如需根据扫描结果补充说明）

**Interfaces:**
- Consumes: 已通过测试的本地仓库与本机汉化结果。
- Produces: 公开 GitHub 仓库与可访问 URL。

- [ ] **Step 1: 最终测试**

Run:

```bash
npm test
npm run check
git status --short
```

Expected: 测试通过，工作区只包含预期源码与文档。

- [ ] **Step 2: 加载安全扫描技能**

调用 `security-scan`，对仓库执行 L2 或 L3 扫描。记录发现的问题；高危问题必须修复后重新扫描，未修复的中低危问题必须在发布说明中披露。

- [ ] **Step 3: 修复并回归**

若扫描发现 secret、危险命令、不可信下载或路径泄露，修改对应文件并重新运行 `npm test`、`npm run check` 和安全扫描。

- [ ] **Step 4: 创建公开仓库**

使用 GitHub MCP 创建：

- Name: `antigravity-zh-cn-2.36.0`
- Owner: `qingmang-66`
- Visibility: `public`
- Description: `Safe, reproducible Simplified Chinese localization for Antigravity 2.36.0`
- 不初始化 README，避免与本地文件冲突。

- [ ] **Step 5: 推送源码**

使用 GitHub MCP `push_files` 或带提交的 Git 推送，包含：

- `src/`、`vendor/`、`scripts/`、`tests/`
- `README.md`、`LICENSE`、`NOTICE`、`.gitattributes`、`.gitignore`
- `package.json`、`.github/workflows/tests.yml`
- 设计与实施计划文档

严禁包含 `*.asar`、`backups/`、`artifacts/`、`node_modules/` 和本机用户配置。

- [ ] **Step 6: 验证公开仓库**

检查 GitHub 文件列表、README 渲染、LICENSE、最新提交和 Actions 状态。确认仓库中不存在二进制 ASAR 或敏感路径。

- [ ] **Step 7: 汇报**

返回：

- 本机汉化状态与回滚命令。
- GitHub 仓库 URL。
- 测试与安全扫描结果。
- 已知限制和后续官方更新注意事项。
