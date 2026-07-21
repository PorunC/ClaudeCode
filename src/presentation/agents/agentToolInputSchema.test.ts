import { describe, expect, test } from 'bun:test'
import { z } from 'zod/v4'
import { zodToJsonSchema } from '../../utils/zodToJsonSchema.js'
import { createAgentToolInputSchema } from './agentToolInputSchema.js'

function createSchema(
  overrides: Partial<Parameters<typeof createAgentToolInputSchema>[0]> = {},
) {
  return createAgentToolInputSchema({
    includeCwd: false,
    backgroundTasksDisabled: false,
    isForkSubagentEnabled: () => false,
    isolationValues: ['worktree'] as const,
    isolationDescription:
      'Isolation mode. "worktree" creates a temporary git worktree so the agent works on an isolated copy of the repo.',
    permissionModeSchema: () => z.enum(['default', 'plan']),
    ...overrides,
  })
}

describe('Agent Tool input schema presentation contract', () => {
  test('preserves the default model-facing fields and descriptions', () => {
    const schema = zodToJsonSchema(createSchema()())
    const properties = schema.properties as Record<
      string,
      { description?: string; enum?: string[] }
    >

    expect(Object.keys(properties)).toEqual([
      'description',
      'prompt',
      'subagent_type',
      'model',
      'run_in_background',
      'name',
      'team_name',
      'mode',
      'isolation',
    ])
    expect(schema.required).toEqual(['description', 'prompt'])
    expect(schema.additionalProperties).toBe(false)
    expect(properties.description?.description).toBe(
      'A short (3-5 word) description of the task',
    )
    expect(properties.prompt?.description).toBe(
      'The task for the agent to perform',
    )
    expect(properties.subagent_type?.description).toBe(
      'The type of specialized agent to use for this task',
    )
    expect(properties.model).toMatchObject({
      description:
        "Optional model override for this agent. Takes precedence over the agent definition's model frontmatter. If omitted, uses the agent definition's model, or inherits from the parent.",
      enum: ['sonnet', 'opus', 'haiku'],
    })
    expect(properties.run_in_background?.description).toBe(
      'Set to true to run this agent in the background. You will be notified when it completes.',
    )
    expect(properties.name?.description).toBe(
      'Name for the spawned agent. Makes it addressable via SendMessage({to: name}) while running.',
    )
    expect(properties.team_name?.description).toBe(
      'Team name for spawning. Uses current team context if omitted.',
    )
    expect(properties.mode).toMatchObject({
      description:
        'Permission mode for spawned teammate (e.g., "plan" to require plan approval).',
      enum: ['default', 'plan'],
    })
    expect(properties.isolation).toMatchObject({
      description:
        'Isolation mode. "worktree" creates a temporary git worktree so the agent works on an isolated copy of the repo.',
      enum: ['worktree'],
    })
  })

  test('projects cwd and remote isolation only when composed', () => {
    const enabled = createSchema({
      includeCwd: true,
      isolationValues: ['worktree', 'remote'] as const,
      isolationDescription: 'internal isolation',
    })()
    const disabled = createSchema()()
    const input = {
      description: 'Inspect code',
      prompt: 'Review the module',
      cwd: '/workspace',
      isolation: 'remote' as const,
    }

    expect(enabled.parse(input)).toMatchObject(input)
    expect(disabled.safeParse(input).success).toBe(false)
    expect(
      disabled.parse({ ...input, isolation: 'worktree' }),
    ).not.toHaveProperty('cwd')
  })

  test('omits background execution for either established gate', () => {
    const input = {
      description: 'Inspect code',
      prompt: 'Review the module',
      run_in_background: true,
    }

    expect(createSchema()().parse(input)).toMatchObject(input)
    expect(
      createSchema({ backgroundTasksDisabled: true })().parse(input),
    ).not.toHaveProperty('run_in_background')
    expect(
      createSchema({ isForkSubagentEnabled: () => true })().parse(input),
    ).not.toHaveProperty('run_in_background')
  })

  test('evaluates the fork gate once when the lazy schema initializes', () => {
    let gateReads = 0
    const schema = createSchema({
      isForkSubagentEnabled: () => {
        gateReads++
        return false
      },
    })

    expect(gateReads).toBe(0)
    expect(schema()).toBe(schema())
    expect(gateReads).toBe(1)
  })
})
