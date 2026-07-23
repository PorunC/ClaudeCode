# 扩展与排障：修改前后的最小路径

## 先判断 owner

| 要改的能力 | 首先阅读 | 验证重点 |
| --- | --- | --- |
| Tool | `src/Tool.ts`、`src/tools.ts`、`src/infrastructure/tools/` | schema、权限、取消、结果和日志 |
| slash command | `src/commands.ts`、对应 `src/commands/<name>/` | 参数解析、状态更新、错误展示 |
| Application use case | `src/application/` ports、domain policy | 输入输出契约、依赖方向、测试证据 |
| MCP/Plugin/Skill | `src/services/mcp/`、`src/utils/plugins/`、`src/skills/` | 不可信输入、认证、超时、卸载 |
| UI | `src/screens/`、`src/components/`、`src/ink/` | React 状态、键盘、流式更新、shutdown |
| Session/Settings | `src/utils/session*`、`src/utils/settings/` | 原子写入、恢复、优先级、脱敏 |

## 新增 Tool 的最小步骤

1. 在 Tool contract 中声明唯一 name、输入 schema、权限提示和输出形状。
2. 把实现放在对应 `src/tools/<ToolName>/`，只通过 context ports 访问文件、Shell、MCP 或 Agent。
3. 在 `src/tools.ts` 注册，确认 ToolSearch/feature gate 不会静默隐藏它。
4. 覆盖 schema 拒绝、permission deny、用户取消、超时、重复调用和过大输出。
5. 用 `bun run check:architecture`、`bun run version` 和目标 command 做 smoke check。

## 排障决策树

```mermaid
flowchart TD
  symptom["现象"] --> boot{"能到 dev-entry?"}
  boot -->|否| deps[检查 Bun、依赖和 package script]
  boot -->|是| missing{有 missing_relative_imports?}
  missing -->|是| restore["定位 import、gate、调用方和恢复证据"]
  missing -->|否| route{"入口 / query / tool 哪层?"}
  route --> entry[检查 cli/main/init/setup]
  route --> query[检查 processUserInput/queryRuntime/stream]
  route --> tool[检查 schema/hook/permission/execute]
  route --> state[检查 settings/session/cache/cleanup]
  entry --> logs[收集最小日志和命令输出]
  query --> logs
  tool --> logs
  state --> logs
```

当前恢复树优先执行：

```bash
bun run version
bun run dev --help
bun run check:architecture
```

[已确认] 架构检查实现位于 `scripts/check-architecture.ts:1130-1203,1277-1339`，测试证据位于 `scripts/check-architecture.test.ts`；它能证明依赖策略、循环和登记的缺口，不等价于完整 CLI 端到端成功。

扫描器报告的缺失导入、架构 baseline 中登记的 unresolved edge、TypeScript 错误和外部服务不可达是不同问题，记录时要分开。

## 修改后的自审

- 是否改变了 Tool 的权限、取消、`tool_use_id` 或结果协议？
- 是否把未验证的外部响应写成了源码事实？
- 是否引入跨层 import、循环依赖或隐式全局状态？
- 是否给 session/settings/task 写入增加了损坏恢复和并发说明？
- 是否同步了 feature gate、帮助文本、文档和源码行号？

## 术语速查

| 术语 | 含义 |
| --- | --- |
| Agent loop | 模型请求、Tool 执行、结果回填和下一轮请求组成的控制循环 |
| Tool contract | Tool 的 schema、权限、context、取消和结果协议 |
| MCP | 让外部 server 暴露 tools/resources/prompts 的协议 |
| Compact | 在上下文接近限制时压缩历史并建立新的边界 |
| Sidechain | 子 Agent 或后台任务独立的 transcript 分支 |
| Feature gate | 编译、用户类型、远程开关和 policy 的组合判断 |
| Bridge | 连接远程控制端与本地 REPL/会话的 transport 和状态机 |

更多待确认项见 [审计附录](06-audit.md)。
