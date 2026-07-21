import { feature } from 'bun:bundle'
import { createAgentToolInputSchema } from '../presentation/agents/agentToolInputSchema.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { permissionModeSchema } from '../utils/permissions/PermissionMode.js'
import { isForkSubagentEnabled } from '../tools/AgentTool/forkSubagent.js'

// The model-facing schema and launch lifecycle share this process-level gate.
// eslint-disable-next-line custom-rules/no-process-env-top-level
export const isAgentBackgroundTasksDisabled = isEnvTruthy(
  process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS,
)

export const agentToolInputSchema = createAgentToolInputSchema({
  includeCwd: feature('KAIROS') ? true : false,
  backgroundTasksDisabled: isAgentBackgroundTasksDisabled,
  isForkSubagentEnabled,
  isolationValues:
    "external" === 'ant'
      ? (['worktree', 'remote'] as const)
      : (['worktree'] as const),
  isolationDescription:
    "external" === 'ant'
      ? 'Isolation mode. "worktree" creates a temporary git worktree so the agent works on an isolated copy of the repo. "remote" launches the agent in a remote CCR environment (always runs in background).'
      : 'Isolation mode. "worktree" creates a temporary git worktree so the agent works on an isolated copy of the repo.',
  permissionModeSchema,
})
