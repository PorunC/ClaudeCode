import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import command from '../commands/init.js'
import { createInitVariantResolver } from './initCommand.js'

describe('init command composition', () => {
  test('short-circuits runtime reads when the compile-time gate is disabled', () => {
    const events: string[] = []
    const resolve = createInitVariantResolver({
      isNewInitEnabled: () => {
        events.push('feature')
        return false
      },
      getUserType: () => {
        events.push('user')
        return 'ant'
      },
      getNewInitEnvironmentValue: () => {
        events.push('environment')
        return '1'
      },
      isEnvironmentTruthy: () => {
        events.push('truthy')
        return true
      },
    })

    expect(resolve()).toBe('legacy')
    expect(events).toEqual(['feature'])
  })

  test('short-circuits the environment override for internal users', () => {
    const events: string[] = []
    const resolve = createInitVariantResolver({
      isNewInitEnabled: () => {
        events.push('feature')
        return true
      },
      getUserType: () => {
        events.push('user')
        return 'ant'
      },
      getNewInitEnvironmentValue: () => {
        events.push('environment')
        return '0'
      },
      isEnvironmentTruthy: () => {
        events.push('truthy')
        return false
      },
    })

    expect(resolve()).toBe('new')
    expect(events).toEqual(['feature', 'user'])
  })

  test('reads and parses the environment override for external users', () => {
    const events: unknown[] = []
    let environmentValue = '0'
    const resolve = createInitVariantResolver({
      isNewInitEnabled: () => {
        events.push('feature')
        return true
      },
      getUserType: () => {
        events.push('user')
        return 'external'
      },
      getNewInitEnvironmentValue: () => {
        events.push('environment')
        return environmentValue
      },
      isEnvironmentTruthy: value => {
        events.push(['truthy', value])
        return value === '1'
      },
    })

    expect(resolve()).toBe('legacy')
    environmentValue = '1'
    expect(resolve()).toBe('new')
    expect(events).toEqual([
      'feature',
      'user',
      'environment',
      ['truthy', '0'],
      'feature',
      'user',
      'environment',
      ['truthy', '1'],
    ])
  })

  test('keeps gates and persistence in Bootstrap behind the legacy facade', () => {
    const bootstrap = readFileSync(
      new URL('./initCommand.ts', import.meta.url),
      'utf8',
    )
    const application = readFileSync(
      new URL('../application/commands/initCommand.ts', import.meta.url),
      'utf8',
    )
    const domain = readFileSync(
      new URL('../domain/commands/initVariant.ts', import.meta.url),
      'utf8',
    )
    const presentation = readFileSync(
      new URL('../presentation/commands/init.ts', import.meta.url),
      'utf8',
    )
    const facade = readFileSync(
      new URL('../commands/init.ts', import.meta.url),
      'utf8',
    )

    expect(bootstrap).toContain("feature('NEW_INIT')")
    expect(bootstrap).toContain('process.env.USER_TYPE')
    expect(bootstrap).toContain('process.env.CLAUDE_CODE_NEW_INIT')
    expect(bootstrap).toContain('isEnvTruthy')
    expect(bootstrap).toContain('maybeMarkProjectOnboardingComplete')
    expect(bootstrap).toContain('createInitCommand(initCommandUseCase)')

    for (const source of [application, domain, presentation, facade]) {
      expect(source).not.toContain("from 'bun:bundle'")
      expect(source).not.toContain('process.env')
      expect(source).not.toContain('isEnvTruthy')
      expect(source).not.toContain('maybeMarkProjectOnboardingComplete')
    }
    expect(presentation).toContain('/application/commands/initCommand.js')
    expect(facade).toBe(
      "export { initCommand as default } from '../bootstrap/initCommand.js'\n",
    )
  })

  test('keeps the default export as a valid built-in prompt command', () => {
    expect(command.type).toBe('prompt')
    expect(command.name).toBe('init')
    expect(command.contentLength).toBe(0)
    expect(command.progressMessage).toBe('analyzing your codebase')
    expect(command.source).toBe('builtin')
  })
})
