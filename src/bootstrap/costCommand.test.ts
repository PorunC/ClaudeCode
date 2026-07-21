import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import command from '../commands/cost/index.js'
import { call as facadeCall } from '../commands/cost/cost.js'
import { call } from './costCommand.js'
import { isCostCommandHidden } from './costCommandVisibility.js'

describe('cost command composition', () => {
  test('preserves metadata, lazy runtime, and facade identity', async () => {
    expect(command).toMatchObject({
      type: 'local',
      name: 'cost',
      description: 'Show the total cost and duration of the current session',
      supportsNonInteractive: true,
    })
    expect(facadeCall).toBe(call)
    await expect(command.load()).resolves.toEqual({ call })
  })

  test('short-circuits internal visibility before subscriber lookup', () => {
    const internalEvents: string[] = []
    expect(
      isCostCommandHidden({
        isInternalUser: () => {
          internalEvents.push('internal')
          return true
        },
        isClaudeAISubscriber: () => {
          internalEvents.push('subscriber')
          return true
        },
      }),
    ).toBe(false)
    expect(internalEvents).toEqual(['internal'])

    const subscriberEvents: string[] = []
    expect(
      isCostCommandHidden({
        isInternalUser: () => {
          subscriberEvents.push('internal')
          return false
        },
        isClaudeAISubscriber: () => {
          subscriberEvents.push('subscriber')
          return true
        },
      }),
    ).toBe(true)
    expect(subscriberEvents).toEqual(['internal', 'subscriber'])
  })

  test('keeps runtime state out of Domain, Application, Presentation, and metadata', () => {
    const sources = [
      ['domain', '../domain/cost/costSummary.ts', 'ts'],
      ['application', '../application/cost/getCostSummary.ts', 'ts'],
      ['presentation', '../presentation/commands/cost.ts', 'ts'],
      ['metadata', '../commands/cost/index.ts', 'ts'],
    ] as const
    const forbiddenImports = [
      '../../cost-tracker.js',
      '../cost-tracker.js',
      '../../utils/auth.js',
      '../utils/auth.js',
      '../../application/rateLimits/state.js',
      '../application/rateLimits/state.js',
      '../../infrastructure/cost/sessionCost.js',
    ]

    for (const [name, relativePath, loader] of sources) {
      const source = readFileSync(
        new URL(relativePath, import.meta.url),
        'utf8',
      )
      const imports = new Bun.Transpiler({ loader }).scanImports(source)
      expect(
        imports.filter(imported =>
          forbiddenImports.includes(imported.path),
        ),
        `${name} imports concrete runtime state`,
      ).toEqual([])
      if (name !== 'metadata') {
        expect(source, `${name} reads environment state`).not.toContain(
          'process.env',
        )
      }
    }

    const metadata = readFileSync(
      new URL('../commands/cost/index.ts', import.meta.url),
      'utf8',
    )
    expect(metadata).toContain('isCostCommandHidden')
    expect(metadata).toContain("import('./cost.js')")
    expect(metadata).not.toContain('cost-tracker')
    expect(metadata).not.toContain('process.env')
  })

  test('binds existing auth, limits, environment, and cost adapters in Bootstrap', () => {
    const runtime = readFileSync(
      new URL('./costCommand.ts', import.meta.url),
      'utf8',
    )
    const visibility = readFileSync(
      new URL('./costCommandVisibility.ts', import.meta.url),
      'utf8',
    )
    expect(runtime).toContain('createGetCostSummaryUseCase')
    expect(runtime).toContain('getCurrentClaudeAiLimits')
    expect(runtime).toContain('formatCurrentSessionCost')
    expect(runtime).toContain('createCostCommandCall')
    expect(runtime).toContain("process.env.USER_TYPE === 'ant'")
    expect(visibility).toContain('isClaudeAISubscriber')
    expect(visibility).toContain("process.env.USER_TYPE === 'ant'")
  })
})
