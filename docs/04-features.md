# 功能专题：门控能力与隐藏模块

这些能力与主 Agent loop 解耦，通过编译期、用户类型、GrowthBook 远程开关和本地 policy 组合启用。目录存在不代表当前构建或账户一定可用。

## 三层 Feature gate

```mermaid
flowchart TD
  compile["compile-time feature()"] --> user["USER_TYPE / build flavor"]
  user --> remote[GrowthBook remote flag]
  remote --> policy[local policy / permissions]
  policy --> enabled[feature enabled]
  compile -->|false| off[disabled]
  user -->|not allowed| off
  remote -->|false / unavailable| off
  policy -->|deny| off
```

编译开关决定代码是否进入构建，`USER_TYPE` 决定内部/公开能力，GrowthBook 决定远程 rollout；覆盖环境变量和测试注入只适用于受控诊断。开关列表和远程值会随版本变化，应以 `src/services/analytics/growthbook.ts` 与调用处为准。

[已确认] 本地组合入口可在 `src/main.tsx:73-78,174,230-259` 和 `src/queryRuntime.ts:15-126` 看到；GrowthBook 读取和远程值处理位于 `src/services/analytics/growthbook.ts:601-914`。最终构建是否保留某个 gate 分支标为 [待确认]。

## 隐藏命令、参数和环境变量

`src/commands.ts` 和 `src/commands/` 是 slash command 的事实来源；`src/main.tsx`/`cli.tsx` 是 CLI 参数来源。专题清单中的“隐藏”只表示默认帮助不展示，实际可见性还受 build gate 和用户类型影响。常见类别包括：

- 调试、诊断、性能和 heap dump；
- Bridge、remote setup、MCP、插件和 Skills 管理；
- plan、teleport、tasks、memory、thinkback 和实验 UI；
- provider、OAuth、session、sandbox、output style 和环境覆盖。

环境变量应按“功能开关、模型/provider、认证、会话、调试”分类查找；不要把仓库中的内部变量当作公开稳定 API。

## Buddy

Buddy 是由 `src/buddy/` 和对应 UI/commands 提供的 AI 电子宠物：物种、稀有度、闪光、外观和五维属性由确定性输入生成，命令、动画和气泡状态与主 REPL 分开。它可以通过提示注入提供轻量上下文，但不应改变 Tool 权限或会话事实；上线时间和最终构建包含情况标为 [待确认]。

## Kairos

Kairos 将 Dream、Proactive Mode、Cron 和持久任务组合成后台循环：

```mermaid
flowchart LR
  idle[空闲会话] --> gate[compile + user + remote gate]
  gate -->|允许| scheduler[Cron / jitter scheduler]
  scheduler --> dream[AutoDream: 提取、去重、写入日志]
  scheduler --> proactive[Proactive: SleepTool + 主动提示]
  dream --> lock[session / memory lock]
  proactive --> task[后台 Task]
  lock --> persisted[持久状态]
  task --> persisted
```

Dream 需要按会话锁和每日边界避免重复整理；Proactive 需要可取消、可观测的后台任务。GrowthBook/账户能力和外部调度服务不在当前恢复树中。

## Ultraplan 与 Teleport

Ultraplan 是远程深度规划路径，通常由关键词或显式命令触发，使用 CCR/远程会话生成计划；Teleport 用 Git Bundle 等方式在本地 worktree 与远程执行环境之间搬运上下文和变更。轮询不能只看 session idle，还要确认计划状态、产物和错误；`external === ant` 等构建条件仍是 [待确认]。

## Coordinator

Coordinator/Worker 将多 Agent 工作拆为领取、执行、汇报、收口四阶段，使用 mailbox 和 Scratchpad 共享必要知识，并限制并发、工具和权限范围。父任务必须验证 Worker 产物、处理失败和冲突，不能把不确定结果直接当作完成。

上述专题的共同边界：它们可以生成任务或输入，但最终副作用仍回到 [运行时](02-runtime.md) 的 Tool、权限、会话和 shutdown 链。
