import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolveAgentSkill } from './agentSkillSelection.js'
import { findCommand, getCommand, hasCommand } from './commandLookup.js'

type TestCommand = {
  name: string
  aliases?: string[]
  userFacingName?: () => string
}

function command(
  name: string,
  overrides: Partial<TestCommand> = {},
): TestCommand {
  return {
    name,
    ...overrides,
  }
}

describe('command lookup application rules', () => {
  test('matches canonical, user-facing, and alias names', () => {
    const canonical = command('canonical')
    const userFacing = command('plugin:visible', {
      userFacingName: () => 'visible',
    })
    const aliased = command('aliased', { aliases: ['short'] })
    const commands = [canonical, userFacing, aliased]

    expect(findCommand('canonical', commands)).toBe(canonical)
    expect(findCommand('visible', commands)).toBe(userFacing)
    expect(findCommand('short', commands)).toBe(aliased)
    expect(hasCommand('missing', commands)).toBe(false)
  })

  test('preserves the missing-command diagnostic', () => {
    const commands = [
      command('zeta', { aliases: ['z'] }),
      command('internal-alpha', { userFacingName: () => 'alpha' }),
    ]

    expect(() => getCommand('missing', commands)).toThrow(
      'Command missing not found. Available commands: alpha, zeta (aliases: z)',
    )
  })
})

describe('agent skill selection', () => {
  test('prefers direct aliases over plugin-qualified and suffix matches', () => {
    const direct = command('direct', { aliases: ['review'] })
    const qualified = command('plugin:review')
    const suffix = command('other:review')

    expect(
      resolveAgentSkill('review', [direct, qualified, suffix], 'plugin:agent'),
    ).toBe(direct)
  })

  test('prefers the agent plugin namespace before a generic suffix match', () => {
    const suffix = command('other:review')
    const qualified = command('plugin:review')

    expect(
      resolveAgentSkill('review', [suffix, qualified], 'plugin:agent'),
    ).toBe(qualified)
  })

  test('falls back to the first namespaced suffix and then null', () => {
    const suffix = command('other:review')

    expect(resolveAgentSkill('review', [suffix], 'agent')).toBe(suffix)
    expect(resolveAgentSkill('missing', [suffix], 'agent')).toBeNull()
  })

  test('preserves lookup precedence after resolving a suffix name', () => {
    const aliasOwner = command('alias-owner', { aliases: ['other:review'] })
    const suffix = command('other:review')

    expect(resolveAgentSkill('review', [aliasOwner, suffix], 'agent')).toBe(
      aliasOwner,
    )
  })

  test('keeps Agent runtime independent from static command composition', () => {
    const runAgentSource = readFileSync(
      new URL('../../tools/AgentTool/runAgentCore.ts', import.meta.url),
      'utf8',
    )
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      runAgentSource,
    )

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../commands.js',
      ),
    ).toBe(false)
    expect(
      imports.some(
        imported =>
          imported.kind === 'require-call' &&
          imported.path === '../../commands.js',
      ),
    ).toBe(true)
    expect(runAgentSource).toContain(
      'toolUseContext.options.getSkillToolCommands ??',
    )
    expect(runAgentSource).toContain(
      'getSkillToolCommands: toolUseContext.options.getSkillToolCommands',
    )

    const commandFacade = readFileSync(
      new URL('../../commands.ts', import.meta.url),
      'utf8',
    )
    const facadeImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      commandFacade,
    )
    expect(
      facadeImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './application/commands/commandLookup.js',
      ),
    ).toBe(true)

    const queryEngine = readFileSync(
      new URL('../../QueryEngine.ts', import.meta.url),
      'utf8',
    )
    expect(queryEngine.match(/commands,\n\s+getSkillToolCommands,/g)).toHaveLength(
      2,
    )
  })
})
