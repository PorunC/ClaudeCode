# Claude Code 恢复项目文档

本目录描述当前工作区中的 Claude Code 风格本地 Agent。它是从 source map 恢复的研究仓库，不是 Anthropic 官方发行版；版本和恢复边界以根目录 `README.md`、`package.json` 和 [审计与限制](06-audit.md) 为准。

## 按模块阅读

| 模块 | 入口 | 适合回答的问题 |
| --- | --- | --- |
| 总览 | [01-overview.md](01-overview.md) | 项目是什么、从哪里启动、目录和分层如何组织？ |
| 运行时 | [02-runtime.md](02-runtime.md) | 一次输入如何经过模型、Tool、权限、UI 和错误处理？ |
| 平台集成 | [03-platform.md](03-platform.md) | 配置、会话、MCP、插件、Agent、Task 和 Bridge 如何协作？ |
| 功能专题 | [04-features.md](04-features.md) | Feature gate、隐藏命令、Buddy、Kairos、Ultraplan 和 Coordinator 是什么？ |
| 扩展排障 | [05-extension.md](05-extension.md) | 怎样新增能力、定位问题、验证修改？ |
| 审计附录 | [06-audit.md](06-audit.md) | 分析范围、证据等级、已知缺口和文档维护规则是什么？ |

逐文件覆盖、模块聚合、公共 API、依赖边和模块/流程交叉索引位于 [audit/file-manifest.md](audit/file-manifest.md)、[audit/module-manifest.md](audit/module-manifest.md)、[audit/public-api-manifest.md](audit/public-api-manifest.md)、[audit/dependency-manifest.md](audit/dependency-manifest.md) 与 [audit/traceability-matrix.md](audit/traceability-matrix.md)。

## 推荐路线

1. 先读 [总览](01-overview.md)，确认入口和当前可运行状态。
2. 再读 [运行时](02-runtime.md)，沿着用户请求和 `tool_use` 两条主线看源码。
3. 需要外部能力时读 [平台集成](03-platform.md)；只关心实验能力时直接读 [功能专题](04-features.md)。
4. 修改源码前使用 [扩展排障](05-extension.md) 的清单，遇到不确定行为查 [审计附录](06-audit.md)。

## 图表约定

Mermaid 图嵌入模块文档，不再单独维护一份与文字重复的图表目录。图中的实线表示等待调用，虚线表示可选或异步路径，双线表示文件/缓存写入；红色节点代表拒绝、失败或终态。每张图旁边都有源码证据和当前验证边界。

## 当前状态速记

- `bun run version` 和 `bun run dev --help` 是可用的恢复诊断快路径。
- 完整 CLI 会先经过 `src/dev-entry.ts` 的相对导入扫描；当前工作区仍有两个直接阻断项，因此不能把退出码 0 当成完整启动成功。
- 文档中的 `[已确认]`、`[推断]`、`[待确认]` 分别表示源码可直接证明、由调用关系推导、或需要缺失代码/外部服务才能确认。
