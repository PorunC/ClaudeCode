# Claude Code Restored

从 `@anthropic-ai/claude-code` npm 发布包的 source map 还原出的 TypeScript/Bun 研究项目。

> **非官方项目。** 本仓库不代表 Anthropic，也不提供官方支持。源码和商标归原版权方所有。请不要在不了解代码的情况下使用真实生产凭据或运行具有副作用的工具。

## 项目定位

这个仓库的重点是研究一个本地 AI coding agent 的完整运行链路：

```text
终端输入
  -> Ink/React Presentation
  -> Application 对话与工具流程
  -> Domain 规则、状态和策略
  -> Infrastructure 文件、网络、进程、SDK
```

源码保留了 source map 还原态的特征：部分文件包含编译痕迹，部分功能由 Bun 编译开关或 GrowthBook gate 控制，少量内部模块在公开包中没有随发布物恢复。

## 环境要求

- Bun `>= 1.3.5`（本地验证使用 Bun `1.3.14`）
- Node.js `>= 24`
- 已安装 Git

## 快速开始

```bash
bun install
bun run version
bun run dev --help
```

正常情况下，`bun run version` 会打印：

```text
999.0.0-restored
```

当前恢复树还登记了两个既有缺失模块，因此开发入口会在完整 CLI 启动前输出恢复诊断。这不是安装失败，也不是架构重构引入的错误；详见[已知限制](#已知限制)。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `bun install` | 安装 npm 依赖和本地 shims |
| `bun run version` | 启动器版本 smoke test |
| `bun run dev --help` | 查看恢复启动器帮助 |
| `bun run dev` | 启动恢复版 CLI；缺失模块存在时显示诊断 |
| `bun run check:architecture` | 检查依赖方向、层纯度、循环和恢复缺口 |
| `bun test --path-ignore-patterns='mini-claude-code/**'` | 运行主仓库测试 |

`mini-claude-code/` 是一个独立的、未纳入主仓库提交的最小示例。需要单独运行它的测试：

```bash
cd mini-claude-code
bun install
bun test
```

## 架构

当前目标层按职责组织，而不是按文件数量机械拆分：

| 层 | 主要职责 | 允许的依赖 |
| --- | --- | --- |
| `src/bootstrap/` | 启动、依赖组装、feature gate、环境组合 | 所有运行层，用于 composition |
| `src/presentation/` | CLI/UI 渲染、参数解析、用户输入 | Application、Domain、Shared |
| `src/application/` | 用例编排、流程控制、跨模块协调 | Domain、Shared |
| `src/domain/` | 业务规则、领域模型、纯状态转换 | Shared |
| `src/infrastructure/` | 文件系统、网络、进程、数据库、外部 SDK | Application/Domain 接口、Shared |
| `src/shared/` | 无业务含义的纯工具 | Shared |
| `src/compatibility/` | 旧入口、re-export 和兼容 facade | 对应 owner 模块 |

依赖方向由 `scripts/check-architecture.ts` 检查：

```mermaid
flowchart LR
  Bootstrap --> Presentation
  Bootstrap --> Application
  Bootstrap --> Infrastructure
  Bootstrap --> Domain
  Presentation --> Application
  Presentation --> Domain
  Application --> Domain
  Infrastructure --> Application
  Infrastructure --> Domain
  Domain --> Shared
  Application --> Shared
  Presentation --> Shared
  Compatibility --> Bootstrap
```

核心原则：

- Domain 不读取 CLI、UI、文件系统、网络、Bun API 或具体 SDK。
- Application 通过小型 port 接收外部能力，不直接执行底层 I/O。
- Infrastructure 承载外部副作用，Bootstrap 负责把具体实现注入用例。
- feature gate 和环境读取尽量集中在 Bootstrap，保持原有动态读取时机。
- 既有导出先保留 facade，再迁移生产调用方，避免断裂 import。

## 重要目录

| 目录 | 内容 |
| --- | --- |
| `src/entrypoints/` | CLI、SDK 和特殊启动路径 |
| `src/bootstrap/` | 运行时组合和兼容 owner |
| `src/application/` | 可测试的用例流程 |
| `src/domain/` | 纯策略和领域模型 |
| `src/infrastructure/` | 外部系统适配器 |
| `src/presentation/` | React/Ink 视图和命令输出 |
| `src/tools/` | 模型可调用的工具 |
| `src/services/` | 恢复态服务和历史 facade |
| `src/commands/` | 历史命令入口及逐步迁移中的兼容路径 |
| `src/compatibility/` | 明确标记的旧 API 兼容层 |
| `shims/` | 本地包 shim |
| `vendor/` | 恢复或兼容代码 |
| `scripts/` | 架构检查和维护脚本 |

## Feature gates

功能受到多层 gate 控制：

1. Bun 编译期 `feature('...')` 开关。
2. `USER_TYPE` 等环境变量。
3. GrowthBook 远程 feature value。

常见内部或实验能力包括 KAIROS、ULTRAPLAN、BRIDGE、Coordinator、Proactive、MCP 扩展和历史截断。详细说明见：

- [功能专题](docs/04-features.md)：Feature gate、隐藏命令、KAIROS、ULTRAPLAN、BRIDGE 和 Coordinator。
- [平台集成](docs/03-platform.md)：配置、会话、MCP、插件、Agent、Task 和 Bridge 生命周期。
- [运行时](docs/02-runtime.md)：Query、Tool、权限、并发和错误链。

不要为了本地实验绕过 gate 并将内部能力当作稳定公共 API；gate 语义是兼容性的一部分。

## 验证状态

最近一次主仓库验收：

- 架构 source files：`4195`
- 本地依赖边：`15202`
- 静态/动态循环：`0 / 0`
- 主仓库测试：`3581 passed, 0 failed`
- `bun run version`：`999.0.0-restored`
- `bun run check:architecture`：通过

每个架构主题使用独立 commit，提交前运行 `git diff --check`、版本 smoke、针对性测试和架构检查。提交信息使用 `refactor: <single responsibility>`。

## 已知限制

这是从发布物恢复的源码，不是完整上游开发仓库。当前有两类已登记边界：

- `src/dev-entry.ts` 检测到两个缺失的恢复模块，所以完整原始 CLI 入口不会被转发加载。
- 架构检查登记了恢复树中的 unresolved local imports；它们不会被静默当成新依赖或新循环。

主仓库测试默认不包含独立的 `mini-claude-code/` 子仓库。该目录和若干本地分析文档属于工作区中的未跟踪内容，重构和发布流程不会自动删除、暂存或提交它们。

## 贡献变更

1. 先阅读 `AGENTS.md`、`package.json`、`tsconfig.json` 和相关模块。
2. 保护现有未跟踪文件，使用显式文件列表暂存。
3. 一个 commit 只处理一个架构主题。
4. 迁移时先保留兼容入口，再迁移调用方，最后删除旧入口。
5. 提交前运行：

   ```bash
   git diff --check
   bun run version
   bun run check:architecture
   bun test --path-ignore-patterns='mini-claude-code/**'
   ```

## License

源码中的版权声明和上游许可证条款优先于本文档。该仓库仅用于研究和学习，不构成 Anthropic 官方发行版或授权替代品。
