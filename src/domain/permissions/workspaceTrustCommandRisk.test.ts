import { describe, expect, test } from 'bun:test'
import {
  hasWorkspaceSkillOrPluginBash,
  hasWorkspaceSlashCommandBash,
  type WorkspaceTrustCommandDescriptor,
} from './workspaceTrustCommandRisk.js'

const BASH_TOOL_NAME = 'Bash'

function promptCommand(
  overrides: Partial<WorkspaceTrustCommandDescriptor> = {},
): WorkspaceTrustCommandDescriptor {
  return {
    type: 'prompt',
    loadedFrom: 'commands_DEPRECATED',
    source: 'projectSettings',
    allowedTools: [BASH_TOOL_NAME],
    ...overrides,
  }
}

describe('workspace trust command Bash risk', () => {
  test('matches only exact Bash tools and Bash permission prefixes', () => {
    for (const tool of ['Bash', 'Bash(git status:*)']) {
      expect(
        hasWorkspaceSlashCommandBash(
          [promptCommand({ allowedTools: [tool] })],
          BASH_TOOL_NAME,
        ),
      ).toBe(true)
    }

    for (const tool of [
      'bash',
      'Bashful',
      'Bash *',
      ' Bash',
    ]) {
      expect(
        hasWorkspaceSlashCommandBash(
          [promptCommand({ allowedTools: [tool] })],
          BASH_TOOL_NAME,
        ),
      ).toBe(false)
    }
  })

  test('limits slash commands to project and local legacy sources', () => {
    for (const source of ['projectSettings', 'localSettings']) {
      expect(
        hasWorkspaceSlashCommandBash(
          [promptCommand({ source })],
          BASH_TOOL_NAME,
        ),
      ).toBe(true)
    }

    for (const command of [
      promptCommand({ type: 'local' }),
      promptCommand({ loadedFrom: 'skills' }),
      promptCommand({ loadedFrom: 'plugin' }),
      promptCommand({ source: 'plugin' }),
      promptCommand({ source: 'userSettings' }),
      promptCommand({ allowedTools: undefined }),
      promptCommand({ allowedTools: ['Read'] }),
    ]) {
      expect(
        hasWorkspaceSlashCommandBash(
          [command],
          BASH_TOOL_NAME,
        ),
      ).toBe(false)
    }
  })

  test('accepts project-scoped skills and plugins with Bash access', () => {
    for (const loadedFrom of ['skills', 'plugin']) {
      for (const source of [
        'projectSettings',
        'localSettings',
        'plugin',
      ]) {
        expect(
          hasWorkspaceSkillOrPluginBash(
            [promptCommand({ loadedFrom, source })],
            BASH_TOOL_NAME,
          ),
        ).toBe(true)
      }
    }
  })

  test('rejects non-project skills and unrelated commands', () => {
    for (const command of [
      promptCommand({ type: 'local' }),
      promptCommand({ loadedFrom: 'commands_DEPRECATED' }),
      promptCommand({ loadedFrom: 'bundled' }),
      promptCommand({ loadedFrom: 'managed' }),
      promptCommand({ loadedFrom: 'mcp' }),
      promptCommand({ loadedFrom: undefined }),
      promptCommand({ loadedFrom: 'skills', source: 'builtin' }),
      promptCommand({ loadedFrom: 'plugin', source: 'userSettings' }),
      promptCommand({ loadedFrom: 'skills', allowedTools: undefined }),
      promptCommand({ loadedFrom: 'plugin', allowedTools: ['Read'] }),
    ]) {
      expect(
        hasWorkspaceSkillOrPluginBash(
          [command],
          BASH_TOOL_NAME,
        ),
      ).toBe(false)
    }
  })

  test('returns false without a command catalog', () => {
    expect(
      hasWorkspaceSlashCommandBash(undefined, BASH_TOOL_NAME),
    ).toBe(false)
    expect(
      hasWorkspaceSkillOrPluginBash(undefined, BASH_TOOL_NAME),
    ).toBe(false)
    expect(hasWorkspaceSlashCommandBash([], BASH_TOOL_NAME)).toBe(
      false,
    )
    expect(
      hasWorkspaceSkillOrPluginBash([], BASH_TOOL_NAME),
    ).toBe(false)
  })
})
