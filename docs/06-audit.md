# 审计附录：证据、覆盖和已知限制

## 分析范围

本次文档以当前 `src/`、`scripts/`、`shims/`、`vendor/`、根配置和 README 为证据；依赖目录、Git 对象、二进制和外部服务只记录边界，不把推测写成实现。主叙事不复制易过时的逐文件表格，文件级证据集中维护在 audit 清单中。

当前逐文件证据见 [file-manifest.md](audit/file-manifest.md)，473 个直接 owner 目录的聚合统计见 [module-manifest.md](audit/module-manifest.md)，公共 API 导出索引见 [public-api-manifest.md](audit/public-api-manifest.md)，依赖和跨层边清单见 [dependency-manifest.md](audit/dependency-manifest.md)，模块、流程和风险的交叉索引见 [traceability-matrix.md](audit/traceability-matrix.md)。清单由 audit 目录下的生成器维护，代码变化后应重新运行：

```bash
bun run docs/audit/generate-file-manifest.ts
bun run docs/audit/generate-module-manifest.ts
bun run docs/audit/generate-api-manifest.ts
bun run docs/audit/generate-dependency-manifest.ts
```

## 证据等级

| 标记 | 规则 |
| --- | --- |
| `[已确认]` | import/export、函数体、配置或命令输出可以直接证明 |
| `[推断]` | 调用关系支持结论，但完整路径未在当前环境端到端运行 |
| `[待确认]` | 依赖缺失、构建期替换、外部服务或故障注入不可见 |

源码行号引用以当前工作区为准；代码移动后应重新核对。专题文档中的历史统计、内部构建值和面试建议不覆盖源码事实。

## 当前阻断与风险

1. `src/bootstrap/dateChangeAttachment.ts` 和 `src/services/compact/compactCore.ts` 引用缺失的 `services/sessionTranscript/sessionTranscript.js`。
2. `src/bootstrap/promptSuggestionGeneration.test.ts` 引用缺失的 `./promptSuggestion.js`；扫描器当前会把该测试导入计入启动诊断。
3. 架构 baseline 中登记的 unresolved imports 不能简单等同于生产阻断项，需要逐条确认 gate、调用方和是否为裁剪代码。
4. 完整 CLI、真实 Claude API、多 provider、MCP server、GrowthBook 和 Bridge 服务端尚未在本工作区用凭据端到端验证。
5. Linux secure storage 当前是 plaintext 降级；shim/native/vendor 与正式包的 API/ABI 等价性未证明。
6. 强制 kill、损坏 JSONL、多进程同时写 settings/plugin cache/task output、孤儿 Agent 清理和全 Tool 取消覆盖仍需要故障注入测试。

## 维护规则

- 新增模块说明应落在 01–05 中一个 owner 文件，不再为同一主题创建“总览 + 架构 + 图表”三份平行文档。
- Mermaid 图应紧邻它解释的流程，图下写源码证据、成功/失败路径和外部边界。
- 运行状态只在本文件和 [总览](01-overview.md) 维护；专题文档只描述机制，不复制快照。
- 修改源码后先更新对应模块，再运行 `bun run check:architecture`、`bun run version` 或目标命令，最后检查相对链接。

## 文档覆盖矩阵

| 主题 | Canonical 文档 | 关键源码入口 |
| --- | --- | --- |
| 入口、目录、分层 | [01-overview.md](01-overview.md) | `src/dev-entry.ts`、`src/main.tsx` |
| Query、Tool、权限、并发 | [02-runtime.md](02-runtime.md) | `src/queryRuntime.ts`、`src/Tool.ts`、`src/infrastructure/tools/` |
| 配置、会话、MCP、任务、Bridge | [03-platform.md](03-platform.md) | `src/utils/settings/`、`src/utils/sessionStorage.ts`、`src/services/mcp/` |
| Feature gate 和隐藏能力 | [04-features.md](04-features.md) | `src/services/analytics/`、`src/buddy/`、`src/coordinator/` |
| 扩展、调试、术语 | [05-extension.md](05-extension.md) | `src/commands/`、`src/tools/`、`scripts/check-architecture.ts` |

## 审计交付物

| 文件 | 作用 | 当前限制 |
| --- | --- | --- |
| [audit/file-manifest.md](audit/file-manifest.md) | 当前工作区每个文件一行，互斥分类、行数、owner、分析状态和证据入口 | 自动登记不等于逐函数语义完成；清单明确标出剩余批次 |
| [audit/module-manifest.md](audit/module-manifest.md) | 按直接 owner 目录聚合文件数、行数、生产/测试/文档边界和审阅状态 | 未映射目录使用待确认责任边界，不能当作已完成模块分析 |
| [audit/public-api-manifest.md](audit/public-api-manifest.md) | 12,064 个静态导出/重导出记录，含文件、行号、符号、模块和审阅状态 | 静态 export 不等于运行时可达；动态导出和构建裁剪需人工复核 |
| [audit/dependency-manifest.md](audit/dependency-manifest.md) | 4,195 个 src 文件的 15,327 条本地依赖记录、层到层边、unresolved 和外部 specifier | 解析器与架构检查的 edge 计数口径不同；运行时反射仍需复核 |
| [audit/traceability-matrix.md](audit/traceability-matrix.md) | 分层 owner、端到端流程、安全边界、未解决导入和分批审阅顺序 | 核心链路有源码锚点，非核心文件按 manifest 继续推进 |
| [audit/generate-file-manifest.ts](audit/generate-file-manifest.ts) | 可复现的文件扫描和分类脚本 | 只生成元数据，不替代人工逻辑审阅 |
| [audit/generate-module-manifest.ts](audit/generate-module-manifest.ts) | 从文件清单生成模块聚合表 | 只聚合统计，不替代模块职责和分支审阅 |
| [audit/generate-api-manifest.ts](audit/generate-api-manifest.ts) | 扫描静态 export/re-export，生成公共 API 索引 | 不解析运行时动态导出，不替代 API 契约审阅 |
| [audit/generate-dependency-manifest.ts](audit/generate-dependency-manifest.ts) | 扫描 Bun Transpiler 识别的 import/require/dynamic import，生成依赖边清单 | 不替代架构检查器的基线回归和运行时调用分析 |

当前工作区的完整审计尚未声称完成：27 个核心锚点完成逐函数审阅，22 个 Shell/PowerShell 文件完成安全主链审阅但仍有辅助函数待复核，其余 3,071 个生产文件仍是自动静态登记。这些是明确的剩余工作，不应被总览文档或生成清单掩盖。

## 验证快照

| 命令 | 当前结果 | 能证明什么 | 不能证明什么 |
| --- | --- | --- | --- |
| `bun test scripts/check-architecture.test.ts` | 17 pass / 0 fail | 分层、循环、import 分类、已登记恢复缺口 | 完整 CLI 或业务逻辑正确性 |
| `bun test src/tools/BashTool/*.test.* src/tools/PowerShellTool/*.test.* src/infrastructure/process/processLiveness.test.ts` | 28 pass / 0 fail | Shell 组合、normalize、UI/result mapping、search/read、process liveness | parser fuzz、跨平台进程和所有安全分支 |
| `bun run check:architecture` | 4,195 source files；static cycles 0；69 unresolved | 当前架构基线和未登记回归 | unresolved 已修复或完整启动成功 |
| `bun run version` | `999.0.0-restored`；`missing_relative_imports=2` | 恢复入口和版本诊断可运行 | 普通 CLI/REPL 可运行 |
