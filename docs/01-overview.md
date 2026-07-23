# 总览：入口、目录与分层

## 项目定位

[已确认] 这是一个在本地终端运行的 Claude Code 风格 Agent harness。用户提交目标后，程序调用 Claude Messages API；模型返回文本或 `tool_use`，本地执行器在权限检查后读写文件、运行 Shell、调用 MCP 或启动子 Agent，再把 `tool_result` 写回下一轮请求。（证据：`src/queryRuntime.ts`、`src/infrastructure/tools/toolExecution.ts`、`src/Tool.ts`）

它解决的不是“生成一段代码”，而是把模型放进一个可取消、可恢复、可审计的行动循环：

```mermaid
flowchart LR
  user[用户目标] --> context[上下文与 Tool schema]
  context --> model[Claude Messages API]
  model -->|文本| answer[最终回复]
  model -->|tool_use| guard[权限、hook、sandbox]
  guard --> tools[文件、Shell、MCP、Agent]
  tools --> result[tool_result]
  result --> model
  tools -.-> session[(JSONL 会话)]
```

## 运行入口

常用命令是 `bun install`、`bun run version`、`bun run dev --help` 和 `bun run dev`。入口关系如下：

```mermaid
flowchart TD
  shell["bun run dev"] --> dev["src/dev-entry.ts"]
  dev -->|缺失相对导入| diagnostic[恢复诊断并结束]
  dev -->|扫描通过| cli["src/entrypoints/cli.tsx"]
  cli -->|普通 CLI| main["src/main.tsx"]
  cli -->|特殊 action| fast["MCP / daemon / Bridge / SDK"]
  main --> init["init() + setup()"]
  init --> repl["REPL / Ink UI"]
  init --> headless["headless / print"]
```

[已确认] `src/dev-entry.ts` 会在动态导入完整 CLI 前扫描相对导入；当前两个直接缺失项会让普通分支输出诊断后以 0 退出。完整路径是否可运行，应同时检查诊断文本和 `missing_relative_imports`，不能只看 shell exit code。

## 顶层目录职责

| 目录 | 主要职责 | 典型入口 |
| --- | --- | --- |
| `src/entrypoints/`、`src/cli/` | CLI、SDK、MCP 和 transport | `cli.tsx` |
| `src/bootstrap/` | 依赖组装、启动状态、跨层适配 | `main.tsx`、`setup.ts` |
| `src/presentation/`、`src/components/`、`src/screens/`、`src/ink/` | 文本和 Ink/React 呈现 | `REPL.tsx` |
| `src/application/` | 用例编排和 ports | `src/application/*` |
| `src/domain/` | 领域规则和值对象 | `src/domain/*` |
| `src/infrastructure/` | 文件、网络、进程、执行器和 SDK 适配 | `toolExecution.ts` |
| `src/tools/`、`src/Tool.ts` | 模型可调用能力和 Tool contract | `tools.ts`、`Tool.ts` |
| `src/services/` | API、MCP、LSP、分析和兼容 facade | `services/mcp/client.ts` |
| `src/commands/`、`src/commands.ts` | slash command 注册和实现 | `commands.ts` |
| `src/utils/`、`src/shared/` | 设置、会话、权限和纯 helper | `utils/settings/` |
| `src/tasks/`、`src/Task.ts` | 后台任务和输出 | `Task.ts` |
| `src/bridge/`、`src/coordinator/`、`src/buddy/` | gate 保护的远程或实验能力 | 各目录入口 |
| `shims/`、`vendor/`、`src/native-ts/` | 恢复兼容和原生替代 | `package.json` |

## 实际分层

```mermaid
flowchart TB
  bootstrap[Bootstrap / Composition]
  presentation[Presentation / UI]
  application[Application / Use cases]
  domain[Domain / Rules]
  infrastructure[Infrastructure / I/O]
  shared[Shared / Pure helpers]
  compat[Shim / Vendor / Compatibility]
  bootstrap --> presentation
  bootstrap --> application
  presentation --> application
  application --> domain
  application --> infrastructure
  infrastructure --> domain
  application --> shared
  infrastructure --> shared
  infrastructure --> compat
```

允许依赖的方向是 Bootstrap 组装上层，Presentation 调用 Application，Application 使用 Domain 和 Infrastructure ports，Infrastructure 负责副作用；Shared 应保持低耦合。实际代码中仍存在兼容 facade、动态 import 和 feature-gated 绕层，架构检查脚本是事实基线，不把理想分层当成所有文件都已遵守。

## 三种使用形态

| 形态 | 入口 | 结果 |
| --- | --- | --- |
| 交互式 TUI | `main.tsx` → `replLauncher.tsx` → `REPL.tsx` | 流式回复、权限对话框和会话恢复 |
| Headless/print | `main.tsx` 的 print 分支 | 从参数或 stdin 输入，输出文本或结构化事件 |
| 特殊快路径 | `entrypoints/cli.tsx` | `--version`、MCP server、daemon、Bridge 等不挂载完整 TUI |

初学者阅读顺序：`dev-entry.ts` → `cli.tsx` → `main.tsx` → `REPL.tsx` → `queryRuntime.ts` → `toolExecution.ts`。横切的配置、权限、会话和扩展能力见 [运行时](02-runtime.md) 与 [平台集成](03-platform.md)。
