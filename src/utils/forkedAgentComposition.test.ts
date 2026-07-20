import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type {
  PromptCommand,
  PromptCommandExecutionDependencies,
} from '../types/command.js'
import type { ToolUseContext } from '../Tool.js'
import type { AgentDefinition } from '../tools/AgentTool/loadAgentsDir.js'
import { prepareForkedCommandContext } from './forkedAgent.js'

function createContext(baseAgent: AgentDefinition): ToolUseContext {
  return {
    getAppState: () => ({
      toolPermissionContext: {
        alwaysAllowRules: { command: [] },
      },
    }),
    options: {
      agentDefinitions: { activeAgents: [baseAgent] },
    },
  } as unknown as ToolUseContext
}

function createCommand(
  receiveDependencies: (
    dependencies: PromptCommandExecutionDependencies | undefined,
  ) => void,
): PromptCommand {
  return {
    type: 'prompt',
    agent: 'general-purpose',
    allowedTools: [],
    async getPromptForCommand(_args, _context, dependencies) {
      receiveDependencies(dependencies)
      return [{ type: 'text', text: 'prepared skill' }]
    },
  } as PromptCommand
}

describe('forked command composition', () => {
  test('forwards explicitly injected prompt execution dependencies', async () => {
    const baseAgent = { agentType: 'general-purpose' } as AgentDefinition
    const context = createContext(baseAgent)
    const injected: PromptCommandExecutionDependencies = {
      executeShellCommandsInPrompt: async text => text,
    }
    let received: PromptCommandExecutionDependencies | undefined

    const result = await prepareForkedCommandContext(
      createCommand(dependencies => {
        received = dependencies
      }),
      'args',
      context,
      injected,
    )

    expect(received).toBe(injected)
    expect(result.baseAgent).toBe(baseAgent)
    expect(result.skillContent).toBe('prepared skill')
    expect(result.promptMessages[0]).toMatchObject({
      type: 'user',
      message: { content: 'prepared skill' },
    })
  })

  test('preserves the historical three-argument compatibility path', async () => {
    const baseAgent = { agentType: 'general-purpose' } as AgentDefinition
    let received: PromptCommandExecutionDependencies | undefined

    await prepareForkedCommandContext(
      createCommand(dependencies => {
        received = dependencies
      }),
      '',
      createContext(baseAgent),
    )

    expect(typeof received?.executeShellCommandsInPrompt).toBe('function')
  })

  test('keeps the fork utility free of static shell execution imports', () => {
    const source = readFileSync(
      new URL('./forkedAgent.ts', import.meta.url),
      'utf8',
    )
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './promptShellExecution.js',
      ),
    ).toBe(false)
    expect(
      imports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './promptShellExecution.js',
      ),
    ).toBe(true)
  })
})
