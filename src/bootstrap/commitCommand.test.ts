import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { COMMIT_ALLOWED_TOOLS } from '../application/commands/commitCommand.js'
import command from '../commands/commit.js'
import type { ToolUseContext } from '../Tool.js'
import {
  createCommitIdentityInstructionsResolver,
  createCommitPromptInputResolver,
  withCommitCommandTools,
} from './commitCommand.js'

describe('commit command composition', () => {
  test('does not inspect undercover state for external users', () => {
    const events: string[] = []
    const resolve = createCommitIdentityInstructionsResolver({
      getUserType: () => {
        events.push('user')
        return 'external'
      },
      isUndercover: () => {
        events.push('undercover')
        return true
      },
      getUndercoverInstructions: () => {
        events.push('instructions')
        return 'hidden'
      },
    })

    expect(resolve()).toBe('')
    expect(events).toEqual(['user'])
  })

  test('loads instructions only for internal undercover users', () => {
    const events: string[] = []
    let undercover = false
    const resolve = createCommitIdentityInstructionsResolver({
      getUserType: () => {
        events.push('user')
        return 'ant'
      },
      isUndercover: () => {
        events.push('undercover')
        return undercover
      },
      getUndercoverInstructions: () => {
        events.push('instructions')
        return 'hidden'
      },
    })

    expect(resolve()).toBe('')
    undercover = true
    expect(resolve()).toBe('hidden')
    expect(events).toEqual([
      'user',
      'undercover',
      'user',
      'undercover',
      'instructions',
    ])
  })

  test('resolves attribution before the live identity gate', () => {
    const events: string[] = []
    let attribution = 'one'
    let instructions = ''
    const resolve = createCommitPromptInputResolver({
      getCommitAttribution: () => {
        events.push(`attribution:${attribution}`)
        return attribution
      },
      resolveIdentityInstructions: () => {
        events.push(`identity:${instructions}`)
        return instructions
      },
    })

    expect(resolve()).toEqual({
      commitAttribution: 'one',
      identityInstructions: '',
    })
    attribution = 'two'
    instructions = 'hidden'
    expect(resolve()).toEqual({
      commitAttribution: 'two',
      identityInstructions: 'hidden',
    })
    expect(events).toEqual([
      'attribution:one',
      'identity:',
      'attribution:two',
      'identity:hidden',
    ])
  })

  test('replaces only command-scoped allow rules on a copied context', () => {
    const originalState = {
      marker: 'state',
      toolPermissionContext: {
        mode: 'default',
        alwaysAllowRules: {
          command: ['Bash(old)'],
          session: ['Read(file)'],
        },
      },
    }
    const context = {
      marker: 'context',
      getAppState: () => originalState,
    } as unknown as ToolUseContext
    const allowedTools = ['Bash(git status:*)']

    const wrapped = withCommitCommandTools(context, allowedTools)
    const wrappedState = wrapped.getAppState()

    expect(wrapped).not.toBe(context)
    expect((wrapped as unknown as { marker: string }).marker).toBe(
      'context',
    )
    expect(wrappedState).not.toBe(originalState)
    expect(wrappedState.toolPermissionContext.alwaysAllowRules).toEqual({
      command: allowedTools,
      session: ['Read(file)'],
    })
    expect(
      wrappedState.toolPermissionContext.alwaysAllowRules.command,
    ).toBe(allowedTools)
    expect(originalState.toolPermissionContext.alwaysAllowRules).toEqual({
      command: ['Bash(old)'],
      session: ['Read(file)'],
    })
  })

  test('keeps runtime identity and shell adapters in Bootstrap', () => {
    const bootstrap = readFileSync(
      new URL('./commitCommand.ts', import.meta.url),
      'utf8',
    )
    const application = readFileSync(
      new URL('../application/commands/commitCommand.ts', import.meta.url),
      'utf8',
    )
    const domain = readFileSync(
      new URL('../domain/commands/commitIdentity.ts', import.meta.url),
      'utf8',
    )
    const presentation = readFileSync(
      new URL('../presentation/commands/commit.ts', import.meta.url),
      'utf8',
    )
    const facade = readFileSync(
      new URL('../commands/commit.ts', import.meta.url),
      'utf8',
    )

    expect(bootstrap).toContain('process.env.USER_TYPE')
    expect(bootstrap).toContain('getAttributionTexts')
    expect(bootstrap).toContain('isUndercover')
    expect(bootstrap).toContain('getUndercoverInstructions')
    expect(bootstrap).toContain('executeShellCommandsInPrompt')
    expect(bootstrap).toContain("context, '/commit'")

    for (const source of [application, domain, presentation, facade]) {
      expect(source).not.toContain('process.env')
      expect(source).not.toContain('getAttributionTexts')
      expect(source).not.toContain('isUndercover')
      expect(source).not.toContain('getUndercoverInstructions')
      expect(source).not.toContain('executeShellCommandsInPrompt')
    }
    expect(presentation).toContain(
      '/application/commands/commitCommand.js',
    )
    expect(facade).toBe(
      "export { commitCommand as default } from '../bootstrap/commitCommand.js'\n",
    )
  })

  test('keeps the default export and allowed-tool identity stable', () => {
    expect(command).toMatchObject({
      type: 'prompt',
      name: 'commit',
      description: 'Create a git commit',
      contentLength: 0,
      progressMessage: 'creating commit',
      source: 'builtin',
    })
    expect(command.allowedTools).toBe(COMMIT_ALLOWED_TOOLS)
  })
})
