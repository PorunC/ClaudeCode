import { describe, expect, test } from 'bun:test'
import {
  verifyAutoModeGateAccess,
  type AutoModeGateConfig,
  type VerifyAutoModeGateDependencies,
} from './verifyAutoModeGateAccess.js'

type Context = {
  mode: string
  prePlanMode?: string
  isAutoModeAvailable?: boolean
  strippedDangerousRules?: string[]
  restored?: boolean
}

function createHarness(
  overrides: Partial<VerifyAutoModeGateDependencies<Context>> & {
    config?: AutoModeGateConfig
  } = {},
) {
  const events: string[] = []
  const dependencies: VerifyAutoModeGateDependencies<Context> = {
    readAutoModeConfig: async () => {
      events.push('read-config')
      return overrides.config ?? { enabled: 'enabled' }
    },
    isDisabledBySettings: () => false,
    setCircuitBroken: broken => events.push(`circuit:${broken}`),
    getMainModel: () => 'supported-model',
    modelSupportsAutoMode: () => true,
    isAntUser: () => false,
    hasAutoModeOptIn: () => {
      events.push('read-opt-in')
      return false
    },
    getAutoModeFlagCli: () => false,
    setAutoModeActive: active => events.push(`active:${active}`),
    markAutoModeExitAttachment: needed =>
      events.push(`attachment:${needed}`),
    restoreDangerousPermissions: context => {
      events.push('restore')
      return {
        ...context,
        strippedDangerousRules: undefined,
        restored: true,
      }
    },
    setModeToDefault: context => {
      events.push('set-default')
      return { ...context, mode: 'default' }
    },
    formatUnavailableNotification: reason => `notice:${reason}`,
    logDebug: () => {},
    ...overrides,
  }
  return { dependencies, events }
}

function verify(
  context: Context,
  fastMode: boolean,
  dependencies: VerifyAutoModeGateDependencies<Context>,
) {
  return verifyAutoModeGateAccess<Context>(context, fastMode, dependencies)
}

describe('verify auto mode gate application flow', () => {
  test('does not read runtime policy before the remote config resolves', async () => {
    const trace: string[] = []
    let resolveConfig!: (config: AutoModeGateConfig) => void
    const config = new Promise<AutoModeGateConfig>(resolve => {
      resolveConfig = resolve
    })
    const { dependencies } = createHarness({
      readAutoModeConfig: () => {
        trace.push('read-config')
        return config
      },
      isDisabledBySettings: () => {
        trace.push('read-settings')
        return false
      },
    })

    const pending = verify(
      { mode: 'default', isAutoModeAvailable: false },
      false,
      dependencies,
    )
    await Promise.resolve()
    expect(trace).toEqual(['read-config'])

    resolveConfig({ enabled: 'enabled' })
    await pending
    expect(trace).toEqual(['read-config', 'read-settings'])
  })

  test('keeps an enabled carousel available without reading opt-in state', async () => {
    const { dependencies, events } = createHarness()
    const context = { mode: 'default', isAutoModeAvailable: false }

    const result = await verify(
      context,
      false,
      dependencies,
    )
    const next = result.updateContext(context)

    expect(next).toEqual({ mode: 'default', isAutoModeAvailable: true })
    expect(result.notification).toBeUndefined()
    expect(events).toEqual(['read-config', 'circuit:false'])
  })

  test('reads opt-in only when an opt-in carousel can otherwise be shown', async () => {
    for (const disabledBySettings of [true, false]) {
      const { dependencies, events } = createHarness({
        config: { enabled: 'opt-in' },
        isDisabledBySettings: () => disabledBySettings,
        hasAutoModeOptIn: () => {
          events.push('read-opt-in')
          return true
        },
      })
      const context = { mode: 'default', isAutoModeAvailable: false }
      const result = await verify(
        context,
        false,
        dependencies,
      )

      expect(result.updateContext(context).isAutoModeAvailable).toBe(
        !disabledBySettings,
      )
      expect(events.includes('read-opt-in')).toBe(!disabledBySettings)
    }
  })

  test('applies the runtime fast-mode breaker as a model failure', async () => {
    const { dependencies, events } = createHarness({
      config: { enabled: 'enabled', disableFastMode: true },
      getAutoModeFlagCli: () => true,
    })
    const initial = { mode: 'default', isAutoModeAvailable: true }

    const result = await verify(
      initial,
      true,
      dependencies,
    )

    expect(result.notification).toBe('notice:model')
    expect(result.updateContext(initial).isAutoModeAvailable).toBe(false)
    expect(events).toEqual(['read-config', 'circuit:false'])
  })

  test('keeps settings ahead of the remote circuit breaker and model reason', async () => {
    const notices: string[] = []
    const { dependencies } = createHarness({
      config: { enabled: 'disabled' },
      isDisabledBySettings: () => true,
      modelSupportsAutoMode: () => false,
      getAutoModeFlagCli: () => true,
      formatUnavailableNotification: reason => {
        notices.push(reason)
        return reason
      },
    })

    await verify(
      { mode: 'default', isAutoModeAvailable: true },
      false,
      dependencies,
    )

    expect(notices).toEqual(['settings'])
  })

  test('bases notification on the starting snapshot but mutation on fresh state', async () => {
    const { dependencies, events } = createHarness({
      config: { enabled: 'disabled' },
    })
    const result = await verify(
      { mode: 'auto', isAutoModeAvailable: true },
      false,
      dependencies,
    )
    const fresh = { mode: 'acceptEdits', isAutoModeAvailable: true }

    expect(result.notification).toBe('notice:circuit-breaker')
    expect(result.updateContext(fresh)).toEqual({
      mode: 'acceptEdits',
      isAutoModeAvailable: false,
    })
    expect(events).toEqual(['read-config', 'circuit:true'])
  })

  test('evicts a user who entered auto while the config read was pending', async () => {
    const { dependencies, events } = createHarness({
      config: { enabled: 'disabled' },
    })
    const result = await verify(
      { mode: 'default', isAutoModeAvailable: true },
      false,
      dependencies,
    )

    const next = result.updateContext({
      mode: 'auto',
      isAutoModeAvailable: true,
      strippedDangerousRules: ['rule'],
    })

    expect(result.notification).toBeUndefined()
    expect(next).toEqual({
      mode: 'default',
      isAutoModeAvailable: false,
      strippedDangerousRules: undefined,
      restored: true,
    })
    expect(events).toEqual([
      'read-config',
      'circuit:true',
      'active:false',
      'attachment:true',
      'restore',
      'set-default',
    ])
  })

  test('deactivates plan auto state and defuses an auto pre-plan mode', async () => {
    const { dependencies, events } = createHarness({
      config: { enabled: 'disabled' },
    })
    const initial = {
      mode: 'plan',
      prePlanMode: 'auto',
      isAutoModeAvailable: true,
      strippedDangerousRules: ['rule'],
    }
    const result = await verify(
      initial,
      false,
      dependencies,
    )

    expect(result.notification).toBe('notice:circuit-breaker')
    expect(result.updateContext(initial)).toEqual({
      mode: 'plan',
      prePlanMode: 'default',
      isAutoModeAvailable: false,
      strippedDangerousRules: undefined,
      restored: true,
    })
    expect(events).toEqual([
      'read-config',
      'circuit:true',
      'active:false',
      'attachment:true',
      'restore',
    ])
  })

  test('suppresses repeat CLI-only notifications and preserves identity', async () => {
    const { dependencies, events } = createHarness({
      config: { enabled: 'disabled' },
      getAutoModeFlagCli: () => true,
    })
    const initial = { mode: 'default', isAutoModeAvailable: false }
    const result = await verify(
      initial,
      false,
      dependencies,
    )

    expect(result.notification).toBeUndefined()
    expect(result.updateContext(initial)).toBe(initial)
    expect(events).toEqual(['read-config', 'circuit:true'])
  })
})
