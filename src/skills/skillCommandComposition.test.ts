import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { ToolUseContext } from '../Tool.js'
import type {
  PromptCommand,
  PromptCommandExecutionDependencies,
} from '../types/command.js'
import { createSkillCommand } from './loadSkillsDir.js'

function createCommand(
  loadedFrom: 'skills' | 'mcp',
  markdownContent: string,
): PromptCommand {
  const command = createSkillCommand({
    skillName: 'demo',
    displayName: undefined,
    description: 'Demo skill',
    hasUserSpecifiedDescription: true,
    markdownContent,
    allowedTools: ['Bash(git status)'],
    argumentHint: undefined,
    argumentNames: [],
    whenToUse: undefined,
    version: undefined,
    model: undefined,
    disableModelInvocation: false,
    userInvocable: true,
    source: loadedFrom === 'mcp' ? 'mcp' : 'userSettings',
    baseDir: loadedFrom === 'mcp' ? undefined : '/workspace/demo',
    loadedFrom,
    hooks: undefined,
    executionContext: undefined,
    agent: undefined,
    paths: undefined,
    effort: undefined,
    shell: 'powershell',
  })
  if (command.type !== 'prompt') throw new Error('unreachable')
  return command
}

describe('skill command composition', () => {
  test('injects shell execution after skill substitutions and permission wrapping', async () => {
    const command = createCommand(
      'skills',
      'Hello $ARGUMENTS from ${CLAUDE_SKILL_DIR}',
    )
    const originalState = {
      toolPermissionContext: {
        alwaysAllowRules: { userSettings: ['Read'] },
      },
    }
    const context = {
      getAppState: () => originalState,
    } as unknown as ToolUseContext
    const calls: Array<{
      text: string
      slashCommandName: string
      shell: 'bash' | 'powershell' | undefined
      commandRules: string[] | undefined
    }> = []
    const dependencies: PromptCommandExecutionDependencies = {
      async executeShellCommandsInPrompt(
        text,
        wrappedContext,
        slashCommandName,
        shell,
      ) {
        calls.push({
          text,
          slashCommandName,
          shell,
          commandRules:
            wrappedContext.getAppState().toolPermissionContext
              .alwaysAllowRules.command,
        })
        return 'executed prompt'
      },
    }

    const result = await command.getPromptForCommand(
      'world',
      context,
      dependencies,
    )

    expect(result).toEqual([{ type: 'text', text: 'executed prompt' }])
    expect(calls).toEqual([
      {
        text:
          'Base directory for this skill: /workspace/demo\n\nHello world from /workspace/demo',
        slashCommandName: '/demo',
        shell: 'powershell',
        commandRules: ['Bash(git status)'],
      },
    ])
  })

  test('never requests shell execution for remote MCP skills', async () => {
    const command = createCommand('mcp', 'Remote !`echo unsafe`')

    const result = await command.getPromptForCommand(
      '',
      {} as ToolUseContext,
    )

    expect(result).toEqual([
      { type: 'text', text: 'Remote !`echo unsafe`' },
    ])
  })

  test('keeps the skill loader independent from shell tool execution', () => {
    const source = readFileSync(
      new URL('./loadSkillsDir.ts', import.meta.url),
      'utf8',
    )
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(
        imported => imported.path === '../utils/promptShellExecution.js',
      ),
    ).toBe(false)
  })

  test('injects the production runtime at every prompt execution boundary', () => {
    for (const path of [
      '../utils/processUserInput/processSlashCommand.tsx',
      '../tools/AgentTool/runAgentCore.ts',
      '../tools/SkillTool/SkillTool.ts',
    ]) {
      const source = readFileSync(new URL(path, import.meta.url), 'utf8')
      expect(source).toContain('promptCommandExecutionDependencies')
    }
  })
})
