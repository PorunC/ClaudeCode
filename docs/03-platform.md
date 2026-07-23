# 平台集成：配置、会话、MCP、Agent 与 Bridge

## 配置和身份认证

配置来源包括默认值、用户设置、项目设置、managed settings、环境变量和远程设置。加载阶段负责发现、解析、按优先级合并、校验，再生成运行时 context；policy 和权限规则不能被低优先级配置覆盖。凭据从 secure storage 或环境读取，进入 API adapter 时才转换为请求头。

```mermaid
flowchart LR
  defaults[defaults] --> merge[settings merge]
  user[用户 settings] --> merge
  project[项目 settings] --> merge
  managed[managed / remote settings] --> policy[policy + precedence]
  merge --> policy
  env[环境变量] --> auth[auth resolver]
  secure[secure storage] --> auth
  policy --> runtime[运行时配置]
  auth --> api[Claude / provider API]
```

配置和凭据是不同边界：普通 settings 可以写磁盘，token 需要 secure storage/脱敏日志；Linux 当前 secure storage 是已知 plaintext 降级，详见 [审计附录](06-audit.md)。

[已确认] `src/utils/settings/settings.ts:309` 的 `getSettingsForSource` 读取来源，`:416 updateSettingsForSource` 写入来源，`:645 loadSettingsFromDisk` 负责磁盘合并；最终错误集合由 `:856 getSettingsWithErrors` 暴露。

## 会话、上下文和持久化

会话以 append-only JSONL 保存消息、`parentUuid`、tool result、usage 和文件历史。提交用户消息前先落盘，恢复时沿 parent 链重建上下文；compact、snip、microcompact 和 memory 负责降低长会话成本，但摘要不能被当成原始 transcript。

```mermaid
stateDiagram-v2
  [*] --> Created
  Created --> Active: first prompt
  Active --> Active: append message / tool result
  Active --> Compacting: context limit
  Compacting --> Active: compact boundary
  Active --> Suspended: pause / exit
  Suspended --> Restoring: resume
  Restoring --> Active: JSONL + parent chain loaded
  Active --> Closed: shutdown flush
  Closed --> [*]
```

Task 输出、Bridge pointer、plugin cache 和 session transcript 各有 owner；跨进程一致性依赖局部锁、队列和 TTL，不能假设存在统一事务。强制断电、半行 JSONL 和多进程并发仍是待验证风险。

[已确认] transcript 写入入口是 `src/utils/sessionStorage.ts:1354 recordTranscript`，flush 是 `:1529 flushSessionStorage`，恢复路径包括 `:2086 loadTranscriptFromFile` 和 `:3101 loadTranscriptFile`。

## MCP、Plugin、Skill 和 LSP

MCP client 负责配置发现、transport、capability negotiation、认证、工具投影、调用、超时和重连；MCP server 的内容不属于本仓库信任边界。Plugin 提供命令/组件，Skill 通过渐进披露加载说明，LSP 提供诊断和语言服务，三者都不能绕过本地 permission chain。

```mermaid
flowchart TD
  config[MCP / plugin / skill config] --> discover[discover + validate]
  discover --> transport[stdio / HTTP / SSE transport]
  transport --> session[MCP session + capabilities]
  session --> project[project tools/resources/prompts]
  project --> registry[local Tool registry]
  registry --> permission[local permission + sandbox]
  permission --> call[tools/call]
  lsp[LSP manager] --> diagnostics[diagnostics]
  diagnostics --> context[query context / UI]
```

MCP OAuth 要处理 PKCE、401 刷新、SSRF、session id 和 token 不透传；第三方 Plugin/Skill 输入应按不可信内容处理，不能因为它们来自本地目录就跳过审计。

[已确认] MCP 客户端连接、动态 Tool 投影和重连分别落在 `src/services/mcp/client.ts:343 connectToServer`、`:1029 fetchToolsForClient`、`:1304 reconnectMcpServerImpl` 和 `:1585 callMCPTool`；远端 server 的响应和安全性属于 [待确认]。

## Agent、Task、Worktree 和 Coordinator

`AgentTool` 可启动同步或后台 Agent；`Task` 保存状态、输出文件、offset 和取消句柄。子 Agent 只继承经过筛选的上下文和工具，避免把主会话全部复制进子上下文；需要并行改代码时可使用 worktree 隔离，再由父任务处理合并。

```mermaid
flowchart LR
  parent[主 query] --> select[Agent / Task policy]
  select --> local[LocalAgentTask]
  select --> remote[RemoteAgentTask]
  local --> worktree[可选 Git worktree]
  remote --> bridge[Bridge / remote service]
  local --> output[task output + transcript]
  remote --> output
  output --> parent
```

Coordinator 模式在多个 Worker 间分配任务、维护 Scratchpad 和 mailbox；任务领取、完成、失败和取消都必须有明确状态转移，不能用“甩锅式委派”代替父任务收口。真实 gate 和远程协议是否可用，见 [功能专题](04-features.md) 和 [审计附录](06-audit.md)。

## Bridge 远程控制

Bridge 有独立服务器模式和 REPL 内嵌模式，支持 v1/v2 transport、长连接读 + HTTP 写、入站消息去重、JWT/step-up 鉴权、pointer TTL 和崩溃恢复。远程控制只是输入通道，仍要经过本地权限和 session lifecycle，不能直接绕过审批。

```mermaid
stateDiagram-v2
  [*] --> Disabled
  Disabled --> Starting: gate + command
  Starting --> Connected: transport/auth ok
  Connected --> Connected: inbound event / outbound request
  Connected --> Reconnecting: timeout / terminal error
  Reconnecting --> Connected: retry + backoff
  Reconnecting --> Stopped: retry exhausted
  Connected --> Stopped: user exit / shutdown
  Stopped --> [*]
```

外部 API、GrowthBook、Bridge 服务端和 MCP server 的 SLA/响应不在源码中；本文只描述本地客户端边界。

[已确认] Bridge 本地生命周期由 `src/bridge/initReplBridge.ts:104 initReplBridge`、`src/bridge/replBridge.ts:260 initBridgeCore` 和 `src/bridge/bridgeMain.ts:146 runBridgeLoop` 组成；服务端协议只能从客户端 adapter 推断。
