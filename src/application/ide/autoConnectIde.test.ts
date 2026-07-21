import { describe, expect, test } from 'bun:test'
import {
  shouldAutoConnectIde,
  type IdeAutoConnectDependencies,
  type IdeAutoConnectInput,
} from './autoConnectIde.js'

type Runtime = {
  configured?: boolean
  supported?: boolean
  ssePort?: string
  environmentEnabled?: boolean
  environmentDisabled?: boolean
}

function createDependencies(
  runtime: Runtime,
  events?: string[],
): IdeAutoConnectDependencies {
  return {
    getConfiguredAutoConnect: () => {
      events?.push('configured')
      return runtime.configured
    },
    isSupportedTerminal: () => {
      events?.push('supported')
      return runtime.supported ?? false
    },
    getSsePort: () => {
      events?.push('sse')
      return runtime.ssePort
    },
    isEnvironmentEnabled: () => {
      events?.push('environment-enabled')
      return runtime.environmentEnabled ?? false
    },
    isEnvironmentExplicitlyDisabled: () => {
      events?.push('environment-disabled')
      return runtime.environmentDisabled ?? false
    },
  }
}

const emptyInput: IdeAutoConnectInput = {
  ideToInstallExtension: null,
}

describe('IDE auto-connect application policy', () => {
  test('enables every established source independently', () => {
    const cases: Array<[Runtime, IdeAutoConnectInput]> = [
      [{ configured: true }, emptyInput],
      [{}, { ...emptyInput, autoConnectIdeFlag: true }],
      [{ supported: true }, emptyInput],
      [{ ssePort: '1234' }, emptyInput],
      [{}, { ideToInstallExtension: 'cursor' }],
      [{ environmentEnabled: true }, emptyInput],
    ]

    for (const [runtime, input] of cases) {
      expect(shouldAutoConnectIde(createDependencies(runtime), input)).toBe(
        true,
      )
    }
  })

  test('requires at least one enabling source', () => {
    expect(shouldAutoConnectIde(createDependencies({}), emptyInput)).toBe(
      false,
    )
  })

  test('lets the explicit environment disable override every source', () => {
    expect(
      shouldAutoConnectIde(
        createDependencies({ configured: true, environmentDisabled: true }),
        { autoConnectIdeFlag: true, ideToInstallExtension: 'vscode' },
      ),
    ).toBe(false)
  })

  test('preserves short-circuit runtime reads', () => {
    const enabledEvents: string[] = []
    const disabledEvents: string[] = []

    expect(
      shouldAutoConnectIde(
        createDependencies({ configured: true }, enabledEvents),
        emptyInput,
      ),
    ).toBe(true)
    expect(enabledEvents).toEqual([
      'configured',
      'environment-disabled',
    ])

    expect(
      shouldAutoConnectIde(
        createDependencies({}, disabledEvents),
        emptyInput,
      ),
    ).toBe(false)
    expect(disabledEvents).toEqual([
      'configured',
      'supported',
      'sse',
      'environment-enabled',
    ])
  })
})
