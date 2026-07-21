import { z } from 'zod/v4'
import type { PermissionMode } from '../../types/permissions.js'
import { lazySchema } from '../../utils/lazySchema.js'

export type AgentToolInputSchemaConfig = {
  includeCwd: boolean
  backgroundTasksDisabled: boolean
  isForkSubagentEnabled(): boolean
  isolationValues: readonly ['worktree'] | readonly ['worktree', 'remote']
  isolationDescription: string
  permissionModeSchema(): z.ZodType
}

export const agentToolBaseInputSchema = lazySchema(() =>
  z.object({
    description: z
      .string()
      .describe('A short (3-5 word) description of the task'),
    prompt: z.string().describe('The task for the agent to perform'),
    subagent_type: z
      .string()
      .optional()
      .describe('The type of specialized agent to use for this task'),
    model: z
      .enum(['sonnet', 'opus', 'haiku'])
      .optional()
      .describe(
        "Optional model override for this agent. Takes precedence over the agent definition's model frontmatter. If omitted, uses the agent definition's model, or inherits from the parent.",
      ),
    run_in_background: z
      .boolean()
      .optional()
      .describe(
        'Set to true to run this agent in the background. You will be notified when it completes.',
      ),
  }),
)

export type AgentToolInput = z.infer<
  ReturnType<typeof agentToolBaseInputSchema>
> & {
  name?: string
  team_name?: string
  mode?: PermissionMode
  isolation?: 'worktree' | 'remote'
  cwd?: string
}

/** Build the model-facing input contract from Bootstrap-owned gate values. */
export function createAgentToolInputSchema(
  config: AgentToolInputSchemaConfig,
) {
  const fullInputSchema = lazySchema(() => {
    const multiAgentInputSchema = z.object({
      name: z
        .string()
        .optional()
        .describe(
          'Name for the spawned agent. Makes it addressable via SendMessage({to: name}) while running.',
        ),
      team_name: z
        .string()
        .optional()
        .describe('Team name for spawning. Uses current team context if omitted.'),
      mode: config
        .permissionModeSchema()
        .optional()
        .describe(
          'Permission mode for spawned teammate (e.g., "plan" to require plan approval).',
        ),
    })

    return agentToolBaseInputSchema().merge(multiAgentInputSchema).extend({
      isolation: z
        .enum(config.isolationValues)
        .optional()
        .describe(config.isolationDescription),
      cwd: z
        .string()
        .optional()
        .describe(
          'Absolute path to run the agent in. Overrides the working directory for all filesystem and shell operations within this agent. Mutually exclusive with isolation: "worktree".',
        ),
    })
  })

  return lazySchema(() => {
    const schema = config.includeCwd
      ? fullInputSchema()
      : fullInputSchema().omit({ cwd: true })

    // The fork gate remains lazy and session-cached with the schema, matching
    // the historical one-session-per-gate-flip behavior.
    return config.backgroundTasksDisabled || config.isForkSubagentEnabled()
      ? schema.omit({ run_in_background: true })
      : schema
  })
}
