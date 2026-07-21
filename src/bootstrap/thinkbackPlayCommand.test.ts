import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import command from '../commands/thinkback-play/index.js'
import { call as facadeCall } from '../commands/thinkback-play/thinkback-play.js'
import { playAnimation } from '../commands/thinkback/thinkback.js'
import { playThinkbackAnimation } from '../infrastructure/thinkback/playAnimation.js'
import { call } from './thinkbackPlayCommand.js'
import { evaluateThinkbackPlayGate } from './thinkbackPlayCommandGate.js'

describe('thinkback-play command composition', () => {
  test('preserves metadata, lazy runtime, and compatibility identities', async () => {
    expect(command).toMatchObject({
      type: 'local',
      name: 'thinkback-play',
      description: 'Play the thinkback animation',
      isHidden: true,
      supportsNonInteractive: false,
    })
    expect(facadeCall).toBe(call)
    expect(playAnimation).toBe(playThinkbackAnimation)
    await expect(command.load()).resolves.toEqual({ call })
  })

  test('reads the exact established feature gate', () => {
    const gates: string[] = []
    expect(
      evaluateThinkbackPlayGate(gate => {
        gates.push(gate)
        return true
      }),
    ).toBe(true)
    expect(gates).toEqual(['tengu_thinkback'])
  })

  test('keeps concrete plugin, environment, path, and animation IO out of pure layers', () => {
    const sources = [
      ['domain', '../domain/thinkback/thinkbackInstallation.ts', 'ts'],
      ['application', '../application/thinkback/playThinkback.ts', 'ts'],
      ['presentation', '../presentation/commands/thinkbackPlay.ts', 'ts'],
    ] as const
    const forbiddenFragments = [
      'installedPluginsManager',
      'officialMarketplace',
      'growthbook',
      "from 'path'",
      "from 'fs",
      'process.env',
      'process.stdout',
      'playThinkbackAnimation',
    ]

    for (const [name, relativePath] of sources) {
      const source = readFileSync(
        new URL(relativePath, import.meta.url),
        'utf8',
      )
      for (const fragment of forbiddenFragments) {
        expect(source, `${name} contains ${fragment}`).not.toContain(
          fragment,
        )
      }
    }
  })

  test('moves animation IO out of the legacy Thinkback UI', () => {
    const source = readFileSync(
      new URL('../commands/thinkback/thinkback.tsx', import.meta.url),
      'utf8',
    )
    expect(source).toContain('playThinkbackAnimation')
    expect(source).not.toContain("from 'execa'")
    expect(source).not.toContain("from 'fs/promises'")
    expect(source).not.toContain('ink/instances')
    expect(source).not.toContain('execFileNoThrow')
    expect(source).not.toContain('getPlatform')
  })

  test('binds runtime dependencies and gate ownership in Bootstrap', () => {
    const runtime = readFileSync(
      new URL('./thinkbackPlayCommand.ts', import.meta.url),
      'utf8',
    )
    const gate = readFileSync(
      new URL('./thinkbackPlayCommandGate.ts', import.meta.url),
      'utf8',
    )
    const index = readFileSync(
      new URL('../commands/thinkback-play/index.ts', import.meta.url),
      'utf8',
    )
    expect(runtime).toContain('createPlayThinkbackUseCase')
    expect(runtime).toContain('loadThinkbackInstalledPlugins')
    expect(runtime).toContain("process.env.USER_TYPE === 'ant'")
    expect(runtime).toContain('OFFICIAL_MARKETPLACE_NAME')
    expect(runtime).toContain('resolveThinkbackSkillDirectory')
    expect(runtime).toContain('playThinkbackAnimation')
    expect(runtime).toContain('createThinkbackPlayCommandCall')
    expect(gate).toContain(
      'checkStatsigFeatureGate_CACHED_MAY_BE_STALE',
    )
    expect(index).toContain('isEnabled: isThinkbackPlayEnabled')
    expect(index).toContain("import('./thinkback-play.js')")
    expect(index).not.toContain('growthbook')
  })
})
