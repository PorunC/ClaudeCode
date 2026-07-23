# 运行时：命令、请求、Tool 与安全链

## 一次用户请求

```mermaid
sequenceDiagram
  participant U as 用户/REPL
  participant Q as processUserInput/queryRuntime
  participant A as Claude API
  participant E as StreamingToolExecutor
  participant T as Tool
  U->>Q: prompt 或 slash command
  Q->>A: messages + tools + system prompt
  A-->>Q: text_delta / tool_use
  Q->>E: 调度 tool_use
  E->>T: schema + permission + execute
  T-->>E: 结果或错误
  E-->>Q: tool_result（保持 tool_use_id）
  Q->>A: 下一轮请求
  Q-->>U: 流式渲染或最终回复
```

主循环由 `src/queryRuntime.ts` 驱动，`src/query.ts` 是兼容 facade。模型流可能包含文本、thinking、`tool_use`、usage 和错误事件；中断时也会为已启动调用合成结果，避免下一轮消息留下孤立的 `tool_use`。

[已确认] 控制入口是 `src/queryRuntime.ts:232` 的 `query` async generator，状态由 `advanceState`（`:229`）推进；Tool 结果必须带回原始 `tool_use_id`，证据位于 `src/infrastructure/tools/StreamingToolExecutor.ts:45-540`。

## CLI 与 slash command

CLI 参数由 Commander 在 `src/main.tsx`/`src/entrypoints/cli.tsx` 分发；进入 REPL 后，`commands.ts` 注册 slash command，`processSlashCommand` 负责解析、权限和 handler 调用。两者都可能提前结束当前 query，但不是同一套命令：CLI 处理进程级 action，slash command 处理会话内操作。

[已确认] CLI 的普通/特殊 action 分流位于 `src/main.tsx:576` 的 `run` 和 `src/entrypoints/cli.tsx:33` 的 `main`；会话内 command registry 位于 `src/commands.ts:264-530`。

```mermaid
flowchart LR
  argv[argv / stdin] --> commander[Commander parse]
  commander -->|--version / --help| fast[直接输出]
  commander -->|MCP / daemon / Bridge| special[特殊入口]
  commander -->|普通 prompt| repl[REPL]
  repl --> slash{以 / 开头?}
  slash -->|是| registry[commands.ts registry]
  registry --> handler[command handler]
  slash -->|否| query[processUserInput → queryRuntime]
```

## Tool 执行和文件副作用

`src/Tool.ts` 定义 name、description、input schema、权限提示、输出形状和取消约定；`src/tools.ts` 组合内置工具，`src/infrastructure/tools/toolExecution.ts` 统一执行。执行器的顺序是：解析输入 → schema 校验 → hook → permission/sandbox → 工具实现 → 结果截断/序列化 → 日志和 telemetry。

[已确认] `buildTool`（`src/Tool.ts:815`）补齐 Tool 默认 contract，`runToolUse`（`src/infrastructure/tools/toolExecution.ts:146`）进入执行流水线，`checkPermissionsAndCallTool`（`:413`）在副作用前收口权限和 hook。

```mermaid
flowchart TD
  use[model tool_use] --> lookup[Tool registry / ToolSearch]
  lookup --> schema{schema valid?}
  schema -->|否| invalid[tool error]
  schema -->|是| hook[PreToolUse hooks]
  hook --> permission{deny / ask / allow}
  permission -->|deny| denied[拒绝并回填结果]
  permission -->|ask| confirm[用户确认 / classifier]
  confirm -->|拒绝| denied
  confirm -->|允许| sandbox[sandbox 与路径检查]
  permission -->|allow| sandbox
  sandbox --> execute[Tool implementation]
  execute --> sidefx[文件 / Shell / MCP / Agent]
  sidefx --> post[PostToolUse、截断、审计]
  post --> result[tool_result]
```

文件工具通常要求先 `Read` 再 `Edit`，通过 freshness、唯一 `old_string`、路径和权限检查降低覆盖风险。Bash/PowerShell 还要处理 AST、重定向、环境变量、超时和子进程清理；正则匹配不能替代 shell 解析。

## Shell 与 PowerShell 安全执行链

```mermaid
flowchart TD
  input["Bash / PowerShell input"] --> validate["schema + blocking-sleep + platform policy"]
  validate --> parse{"AST parse result"}
  parse -->|"simple / valid"| semantics["semantic validators + subcommand walk"]
  parse -->|"too complex / invalid"| degraded["exact deny + fallback deny scan + ask"]
  parse -->|"parser unavailable"| legacy["legacy parser or conservative ask"]
  semantics --> rules["exact + prefix + deny / ask / allow rules"]
  legacy --> rules
  degraded --> rules
  rules --> paths["path + redirection + cwd + UNC checks"]
  paths --> sandbox["sandbox policy / explicit override"]
  sandbox --> exec["exec + AbortSignal + timeout + progress"]
  exec --> background["foreground / explicit background / auto-background"]
  exec --> result["exit semantics + output persistence + tool_result"]
  background --> task["LocalShellTask + output file + kill handle"]
```

| 阶段 | Bash | PowerShell | 失败/取消行为和证据 |
| --- | --- | --- | --- |
| 输入门 | `BashTool.validateInput` 阻止长 sleep 占用前台 | `PowerShellTool.validateInput` 同时执行 Windows sandbox policy 防线 | `src/tools/BashTool/BashTool.tsx:273 BashTool`；`src/tools/PowerShellTool/PowerShellTool.tsx:272 PowerShellTool` |
| 解析 | `parseForSecurity` 返回 `simple`、`too-complex` 或 `parse-unavailable`；parser abort 视为 too-complex | `parsePowerShellCommandImpl` 检查 UTF-8 字节预算、`pwsh`、两次 timeout、exit code、空输出和 JSON | `src/utils/bash/ast.ts:381 parseForSecurity`、`:400 parseForSecurityFromAst`；`src/utils/powershell/parser.ts:1136 parsePowerShellCommandImpl` |
| 语义安全 | wrapper 展开后检查 eval-like builtin、timeout/nice/env 参数、变量和重定向 | `powershellCommandIsSafe` 顺序运行 Invoke-Expression、下载、Add-Type、COM、script block、splatting、module/WMI 等 validator | `src/utils/bash/ast.ts:2213 checkSemantics`；`src/tools/PowerShellTool/powershellSecurity.ts:1042 powershellCommandIsSafe` |
| 规则优先级 | AST too-complex/semantic fail 仍先跑 exact 和 subcommand deny，之后才降级 ask | parse-failed 仍执行 prefix deny、危险删除 deny，再返回 ask；成功解析后逐 statement 聚合 deny/ask/allow | `src/tools/BashTool/bashPermissions.ts:1089 checkEarlyExitDeny`、`:1129 checkSemanticsDeny`、`:1383 bashToolHasPermission`；`src/tools/PowerShellTool/powershellPermissions.ts:637 powershellToolHasPermission` |
| 路径 | AST redirect 优先于 shell-quote；process substitution、展开路径、cd+git 和危险路径需要 ask/deny | 两遍检查全部 statement，deny 优先；cwd-changing compound、UNC、危险 root 删除和配置路径收紧 | `src/tools/BashTool/pathValidation.ts:1012 checkPathConstraints`；`src/tools/PowerShellTool/pathValidation.ts:1528 checkPathConstraints` |
| 只读判定 | parser/safety/UNC/git/cd 检查后才进入 allowlist | sync heuristic 只处理简单命令；真正 AST read-only auto-allow 在异步 permission 主链 | `src/tools/BashTool/readOnlyValidation.ts:1875 checkReadOnlyConstraints`；`src/tools/PowerShellTool/readOnlyValidation.ts:1112 hasSyncSecurityConcerns`、`:1168 isReadOnlyCommand` |
| Sandbox | sandbox 未启用、policy 允许的显式 override、或 excluded command 时不 sandbox | Windows 强制 sandbox policy 在 `validateInput` 和 `call` 双重拒绝；执行参数仍记录危险 override | `src/tools/BashTool/shouldUseSandbox.ts:132 shouldUseSandbox`；`src/tools/PowerShellTool/PowerShellTool.tsx:219-225,272 PowerShellTool` |
| 执行与后台 | `runShellCommand` 消费 progress，支持显式、timeout 和 Kairos auto-background | `runPowerShellCommand` 使用相同 Task 通道；缺 `pwsh` 作为 pre-flight stderr，而非虚构 exit failure | `src/tools/BashTool/BashTool.tsx:605 runShellCommand`；`src/tools/PowerShellTool/PowerShellTool.tsx:663 runPowerShellCommand` |
| Task 清理 | foreground task 可原地转 background，避免重复注册；agent 退出按 agentId kill | Bash/PowerShell 共用 `LocalShellTask`、输出文件和 kill handle | `src/tasks/LocalShellTask/LocalShellTask.tsx:180 spawnShellTask`、`:293 backgroundTask`、`:515 flushAndCleanup`；`killShellTasks.ts:16 killTask`、`:53 killShellTasksForAgent` |
| 输出 | stdout/stderr、exit semantics、Claude hint、图片和大输出统一映射；超过 64 MiB 的持久文件截断 | 同样先处理 preSpawn/ShellError，再持久化，避免失败命令留下孤立大文件 | `src/tools/BashTool/BashTool.tsx:399-588`；`src/tools/PowerShellTool/PowerShellTool.tsx:376-600` |

[已确认] Bash 的 primary security gate 是 `src/utils/bash/ast.ts`，legacy regex/shell-quote 路径只在 parser 不可用或 feature gate 关闭时生效；PowerShell parser 通过 `pwsh -EncodedCommand` 调用原生 AST，瞬时 spawn/timeout/JSON 错误会从 LRU cache 删除后允许重试。两条链的 parser、permission 和 path validator 均采取“无法证明安全则 ask”的方向，但这不等于所有 shell 语言边角都已覆盖。

[待确认] Bash parser differential、PowerShell AST 版本差异、TOCTOU、符号链接、kill -9、子进程组清理和 fuzz corpus 仍需要跨平台故障注入；现有测试包括 `src/tools/BashTool/bashPermissionComposition.test.ts`、`commandNormalization.test.ts`、`searchReadClassification.test.ts`、`src/tools/PowerShellTool/UI.test.tsx` 和 `src/infrastructure/process/processLiveness.test.ts`，但不能证明完整安全性。

## 权限决策

权限不是一个布尔开关，而是规则、hook、用户确认、sandbox 和工具自身检查的组合。deny 优先于 ask，ask 需要可见的用户决策；hook 不能绕过更低层的路径或 sandbox 安全检查。自动模式分类器只是输入，不能当成最终安全证明。

[已确认] 规则路径由 `src/utils/permissions/permissionRuntime.ts:936` 的 `checkRuleBasedPermissions` 和 `:1023` 的 `hasPermissionsToUseToolInner` 负责；TUI 确认队列由 `src/hooks/useCanUseTool.tsx:29` 的 `useCanUseTool` 建立。

```mermaid
flowchart LR
  request[Tool request] --> rules[permission rules]
  rules -->|deny| stop[拒绝]
  rules -->|ask| hook[PreToolUse hook]
  rules -->|allow| hook
  hook --> sandbox[sandbox / path / command checks]
  sandbox -->|fail| stop
  sandbox -->|pass + ask| user[用户确认]
  sandbox -->|pass + allow| run[执行]
  user -->|否| stop
  user -->|是| run
```

## 并发、取消和错误

工具可以并行启动，但结果仍按协议要求关联到原始 `tool_use_id`；Bash 失败是否取消兄弟工具取决于调度策略。`AbortController` 形成父 query、工具、子进程和后台任务的取消树；超时、用户中断和 shutdown 都必须经过清理路径。

```mermaid
flowchart TD
  root[query abort / SIGINT] --> q[queryRuntime]
  q --> tools[tool controllers]
  tools --> bash[Bash child process]
  tools --> agent[Agent / Task]
  tools --> mcp[MCP request]
  bash --> cleanup[kill + flush output]
  agent --> cleanup
  mcp --> cleanup
  q --> errors[错误转换与重试]
  errors --> display[UI / print / JSONL]
  errors --> cleanup
```

错误处理分为 API 错误转换、工具软失败、权限拒绝、重试耗尽和进程退出；不能只在最外层 `catch`。日志、session flush、MCP/LSP 断开和 temporary file 清理由 `gracefulShutdown`/`cleanupRegistry` 收口。

[已确认] 退出入口是 `src/utils/gracefulShutdown.ts:436` 的 `gracefulShutdown`，同步兜底为 `:381 gracefulShutdownSync`；当前工作区没有对 kill -9、断电或所有 Tool 的取消行为做完整故障注入，因此这些结论标为 [待确认]。
