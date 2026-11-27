# Antigravity 2.36.0 简体中文汉化

一个面向 **Windows 11 x64 + Antigravity ASAR 2.36.0** 的可复现简体中文汉化项目。它在固定上游源码的基础上增加版本/哈希门槛、隔离构建、双备份、原子替换、失败回滚和安装后验证。

本项目**只发布方法与源码，不发布修改后的 `app.asar` 二进制**。

## 支持范围

- 操作系统：Windows 11 x64
- Antigravity `app.asar` 版本：`2.36.0`
- 原始 ASAR 大小：`6729546` 字节
- 原始 ASAR SHA-256：`d2bc25eab00f2ff6f14395e45f13347eef605af5a63f28db7edbfd2ab42a7571`
- Node.js：`>=22.22.2`

版本、大小或哈希任意一项不一致时，脚本会拒绝安装。

## 上游来源

核心翻译引擎与词典来自：

- 仓库：<https://github.com/qqxpee/antigravity2-cn>
- 固定提交：`8ee9617838e7512acb915af06eb30fde5ee321a8`
- 许可：MIT

上游版权与许可保留在 `LICENSE`，本地修改说明见 `NOTICE`。体积较大的运行时与词典不直接入库，而是在首次测试或构建时由 `scripts/ensure-upstream.js` 从固定提交下载，并按 `upstream-assets.json` 中的 SHA-256 校验。

## 安全机制

- 原始包必须先通过固定 SHA-256 校验。
- 候选 ASAR 只在副本上生成，真实客户端在构建阶段不会被修改。
- 校验 ASAR 文件清单、修改白名单、版本保持和 JavaScript 语法。
- 安装前创建 `app.asar.bak` 与仓库外的一份 `backups/<时间戳>/app.asar` 备份。
- 关闭客户端后会再次校验原始包，防止更新竞态。
- 同盘原子替换；替换后校验失败自动回滚。
- 不直接删除文件或目录，旧包与失败候选会保留。
- 不清理 Electron 缓存，避免不可逆删除。

## 使用前准备

1. 保存 Antigravity 中所有未保存的工作。
2. 安装 Node.js 22.22.2 或更高版本。
3. 将本仓库下载或克隆到本地。
4. 运行 `node scripts/ensure-upstream.js` 下载并校验固定上游资产；需要能够访问 `raw.githubusercontent.com`。

## 安装

在仓库根目录打开终端：

```bat
node scripts/verify-baseline.js "%LOCALAPPDATA%/Programs/antigravity/resources/app.asar"
node scripts/build-candidate.js "%LOCALAPPDATA%/Programs/antigravity/resources/app.asar" artifacts/candidate/app.asar
node scripts/install.js --yes --install-dir "%LOCALAPPDATA%/Programs/antigravity"
```

安装脚本会：

1. 再次校验原始基线。
2. 在隔离目录构建候选包。
3. 创建双备份。
4. 关闭正在运行的 Antigravity。
5. 再次确认客户端未在关闭过程中更新。
6. 原子替换并验证汉化标记。
7. 如果安装前客户端正在运行，则重新启动。

如果 Antigravity 安装在其他位置，请把 `--install-dir` 改为实际安装目录。

## 验证

```bat
node scripts/verify-install.js "%LOCALAPPDATA%/Programs/antigravity/resources/app.asar"
npm test
npm run check
```

实机检查建议覆盖：

- 顶部菜单、设置页、侧边栏和主界面按钮为中文。
- 托盘菜单与常见原生弹窗为中文。
- 代码编辑器、终端输出、用户输入和对话正文保持原内容。

## 还原

```bat
node scripts/restore.js --yes --install-dir "%LOCALAPPDATA%/Programs/antigravity"
node scripts/verify-baseline.js "%LOCALAPPDATA%/Programs/antigravity/resources/app.asar"
```

还原脚本会校验 `app.asar.bak` 的版本与 SHA-256，然后恢复原始包。恢复后的 SHA-256 必须与本文档中的基线一致。

## 本机验证记录

- 日期：2026-11-28
- 环境：Windows 11 x64，Antigravity ASAR 2.36.0
- 安装后 ASAR SHA-256：`2890642597adc77e14e21579ce403ddbb1358ddbcf239852bd34f80873351726`
- 原始备份 SHA-256：`d2bc25eab00f2ff6f14395e45f13347eef605af5a63f28db7edbfd2ab42a7571`
- 顶部菜单、设置页、侧边栏、主界面与原生“工作区”菜单显示中文。
- 现有会话中的文档预览保持英文，未被界面翻译污染。
- 本地回归测试：6 项通过。
- 上游固定提交回归测试：82 项通过，3 项跳过；词典对齐与脚本语法检查通过。

## 已知限制

- 上游项目未正式声明支持 Antigravity 2.36.0；本项目是固定提交的兼容封装。
- 2.36.0 新增或重排的词条可能漏译。
- 官方自动更新可能覆盖汉化。更新后请重新核对版本与哈希，不要直接复用旧脚本。
- 修改 `app.asar` 可能影响应用签名或完整性校验。请以实机启动结果为准，并保留备份。
- 第三方源码即使通过测试与安全扫描，也不能保证不存在未知缺陷。

## 开源边界

仓库只包含：

- 固定提交的上游资产清单、校验和与小体积核心源码
- 本地安全封装、安装/还原/验证脚本
- 单元测试与 CI 配置样例 `ci/tests.yml`
- 使用文档、设计文档和实施计划

仓库不包含真实 `app.asar`、备份、缓存、用户配置、凭据或聊天内容。

## 法律声明

本项目遵循 MIT License。使用、修改和分发时请保留 `LICENSE` 与 `NOTICE`。
