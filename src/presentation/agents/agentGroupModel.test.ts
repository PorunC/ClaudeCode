import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  buildAgentGroupViewModel,
  getAgentDisplayType,
  type AgentGroupModelDependencies,
  type AgentGroupParsedInput,
  type AgentGroupToolUse,
} from './agentGroupModel.js'

type Progress = {
  toolUseCount: number
  tokens: number | null
  lastToolInfo: string | null
}

function toolUse(
  id: string,
  input: unknown,
  options: {
    isResolved?: boolean
    isError?: boolean
    outputStatus?: string
    progress?: Progress
  } = {},
): AgentGroupToolUse<Progress> {
  return {
    id,
    input,
    isResolved: options.isResolved ?? true,
    isError: options.isError ?? false,
    outputStatus: options.outputStatus,
    progressMessages: [
      options.progress ?? {
        toolUseCount: 1,
        tokens: 10,
        lastToolInfo: 'Read: source.ts',
      },
    ],
  }
}

function dependencies(
  colorCalls: string[] = [],
): AgentGroupModelDependencies<Progress, string> {
  return {
    parseInput(input) {
      return input === 'invalid'
        ? { success: false }
        : { success: true, data: input as AgentGroupParsedInput }
    },
    calculateStats(progressMessages) {
      return {
        toolUseCount: progressMessages[0]?.toolUseCount ?? 0,
        tokens: progressMessages[0]?.tokens ?? null,
      }
    },
    selectLastToolInfo(progressMessages) {
      return progressMessages[0]?.lastToolInfo ?? null
    },
    getColor(subagentType) {
      colorCalls.push(subagentType)
      return `${subagentType}-color`
    },
    generalPurposeAgentType: 'general-purpose',
  }
}

test('builds foreground agent rows and common type state', () => {
  const result = buildAgentGroupViewModel(
    [
      toolUse(
        'agent-1',
        {
          description: 'Review changes',
          subagent_type: 'reviewer',
          name: 'review-one',
        },
        {
          progress: {
            toolUseCount: 3,
            tokens: 120,
            lastToolInfo: 'Grep: pattern',
          },
        },
      ),
    ],
    dependencies(),
  )

  expect(result).toEqual({
    agents: [
      {
        id: 'agent-1',
        agentType: 'reviewer',
        description: 'Review changes',
        toolUseCount: 3,
        tokens: 120,
        isResolved: true,
        isError: false,
        isAsync: false,
        color: 'reviewer-color',
        descriptionColor: undefined,
        lastToolInfo: 'Grep: pattern',
        taskDescription: undefined,
        name: 'review-one',
      },
    ],
    anyUnresolved: false,
    anyError: false,
    allComplete: true,
    allSameType: true,
    commonType: 'reviewer',
    allAsync: false,
  })
})

test('preserves general and worker display names and aggregate errors', () => {
  const colorCalls: string[] = []
  const result = buildAgentGroupViewModel(
    [
      toolUse('general', { subagent_type: 'general-purpose' }),
      toolUse(
        'worker',
        { subagent_type: 'worker' },
        { isResolved: false, isError: true },
      ),
    ],
    dependencies(colorCalls),
  )

  expect(result.agents.map(agent => agent.agentType)).toEqual([
    'Agent',
    'Agent',
  ])
  expect(result.agents.map(agent => agent.color)).toEqual([
    'general-purpose-color',
    'worker-color',
  ])
  expect(colorCalls).toEqual(['general-purpose', 'worker'])
  expect(result).toMatchObject({
    anyUnresolved: true,
    anyError: true,
    allComplete: false,
    allSameType: true,
    commonType: null,
    allAsync: false,
  })
})

test('formats teammate rows with type color and task description', () => {
  const result = buildAgentGroupViewModel(
    [
      toolUse(
        'teammate',
        {
          name: 'alice',
          subagent_type: 'reviewer',
          description: 'Audit module',
        },
        { outputStatus: 'teammate_spawned' },
      ),
    ],
    dependencies(),
  )

  expect(result.agents[0]).toMatchObject({
    agentType: '@alice',
    description: 'reviewer',
    taskDescription: 'Audit module',
    color: undefined,
    descriptionColor: 'reviewer-color',
    isAsync: true,
    name: 'alice',
  })
  expect(result.allAsync).toBeTrue()
  expect(result.commonType).toBe('@alice')
})

test('recognizes every established background status', () => {
  const result = buildAgentGroupViewModel(
    [
      toolUse('input-background', { run_in_background: true }),
      toolUse('async-output', {}, { outputStatus: 'async_launched' }),
      toolUse('remote-output', {}, { outputStatus: 'remote_launched' }),
      toolUse(
        'unnamed-teammate',
        {},
        { outputStatus: 'teammate_spawned' },
      ),
    ],
    dependencies(),
  )

  expect(result.agents.map(agent => agent.isAsync)).toEqual([
    true,
    true,
    true,
    true,
  ])
  expect(result.allAsync).toBeTrue()
})

test('keeps parser failures and empty groups stable', () => {
  const failed = buildAgentGroupViewModel(
    [toolUse('invalid', 'invalid', { outputStatus: 'teammate_spawned' })],
    dependencies(),
  )
  expect(failed.agents[0]).toMatchObject({
    agentType: 'Agent',
    description: undefined,
    color: undefined,
    taskDescription: undefined,
    name: undefined,
    isAsync: true,
  })

  expect(buildAgentGroupViewModel([], dependencies())).toEqual({
    agents: [],
    anyUnresolved: false,
    anyError: false,
    allComplete: true,
    allSameType: false,
    commonType: null,
    allAsync: true,
  })
})

test('agent display type preserves general, worker, and custom rules', () => {
  expect(getAgentDisplayType(undefined, 'general-purpose')).toBe('Agent')
  expect(
    getAgentDisplayType(
      { subagent_type: 'general-purpose' },
      'general-purpose',
    ),
  ).toBe('Agent')
  expect(
    getAgentDisplayType({ subagent_type: 'worker' }, 'general-purpose'),
  ).toBe('Agent')
  expect(
    getAgentDisplayType({ subagent_type: 'reviewer' }, 'general-purpose'),
  ).toBe('reviewer')
})

test('Agent group model has no React, Tool, SDK, runtime, or IO imports', () => {
  const source = readFileSync(
    new URL('./agentGroupModel.ts', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(imports).toEqual([])
  expect(source).not.toContain('React')
  expect(source).not.toContain('@anthropic-ai/sdk')
  expect(source).not.toContain("from '../../Tool.js'")
  expect(source).not.toContain('process.')
  expect(source).not.toContain('Bun.')
})
