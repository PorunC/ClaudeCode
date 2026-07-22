import { describe, expect, test } from 'bun:test'
import {
  createRemoteControlPermissionModeHandler,
  type RemoteControlPermissionModeDependencies,
} from './handleRemoteControlPermissionMode.js'

type Mode = 'default' | 'bypassPermissions' | 'auto' | 'plan'
type Context = {
  mode: Mode
  isBypassPermissionsModeAvailable: boolean
  retainedContext: string
}
type State = { context: Context; retainedState: string }

function state(overrides: Partial<Context> = {}): State {
  return {
    context: {
      mode: 'default',
      isBypassPermissionsModeAvailable: true,
      retainedContext: 'context',
      ...overrides,
    },
    retainedState: 'state',
  }
}

function dependencies(
  trace: string[],
  overrides: Partial<
    RemoteControlPermissionModeDependencies<Mode, State, Context>
  > = {},
): RemoteControlPermissionModeDependencies<Mode, State, Context> {
  return {
    getContext(current) {
      trace.push('context:get')
      return current.context
    },
    setContext(current, context) {
      trace.push('context:set')
      return { ...current, context }
    },
    isBypassDisabled() {
      trace.push('bypass:disabled')
      return false
    },
    isClassifierFeatureEnabled() {
      trace.push('classifier:enabled')
      return true
    },
    isAutoModeGateEnabled() {
      trace.push('auto:gate')
      return true
    },
    getAutoModeUnavailableNotification() {
      trace.push('auto:reason')
      return 'unavailable reason'
    },
    transitionContext(context, mode) {
      trace.push(`transition:${context.mode}:${mode}`)
      return { ...context, mode }
    },
    schedulePermissionRecheck() {
      trace.push('recheck:schedule')
    },
    ...overrides,
  }
}

function run(
  mode: Mode,
  initialState: State,
  deps: RemoteControlPermissionModeDependencies<Mode, State, Context>,
  trace: string[],
) {
  let currentState = initialState
  const result = createRemoteControlPermissionModeHandler(deps)({
    mode,
    getState() {
      trace.push('state:get')
      return currentState
    },
    updateState(updater) {
      trace.push('state:update')
      currentState = updater(currentState)
    },
  })
  return { result, currentState }
}

describe('remote control permission-mode Application flow', () => {
  test('transitions an allowed mode and schedules prompt rechecks', () => {
    const trace: string[] = []
    const initial = state()
    const { result, currentState } = run(
      'plan',
      initial,
      dependencies(trace),
      trace,
    )

    expect(result).toEqual({ ok: true })
    expect(currentState).toEqual({
      ...initial,
      context: { ...initial.context, mode: 'plan' },
    })
    expect(trace).toEqual([
      'state:update',
      'context:get',
      'transition:default:plan',
      'context:set',
      'recheck:schedule',
    ])
  })

  test('preserves same-mode state while still scheduling prompt rechecks', () => {
    const trace: string[] = []
    const initial = state()
    const { result, currentState } = run(
      'default',
      initial,
      dependencies(trace),
      trace,
    )

    expect(result).toEqual({ ok: true })
    expect(currentState).toBe(initial)
    expect(trace).toEqual([
      'state:update',
      'context:get',
      'recheck:schedule',
    ])
  })

  test('short-circuits disabled bypass mode before reading state', () => {
    const trace: string[] = []
    const { result } = run(
      'bypassPermissions',
      state({ isBypassPermissionsModeAvailable: false }),
      dependencies(trace, {
        isBypassDisabled() {
          trace.push('bypass:disabled')
          return true
        },
      }),
      trace,
    )

    expect(result).toEqual({
      ok: false,
      error:
        'Cannot set permission mode to bypassPermissions because it is disabled by settings or configuration',
    })
    expect(trace).toEqual(['bypass:disabled'])
  })

  test('rejects unavailable bypass mode after the established live read', () => {
    const trace: string[] = []
    const { result } = run(
      'bypassPermissions',
      state({ isBypassPermissionsModeAvailable: false }),
      dependencies(trace),
      trace,
    )

    expect(result).toEqual({
      ok: false,
      error:
        'Cannot set permission mode to bypassPermissions because the session was not launched with --dangerously-skip-permissions',
    })
    expect(trace).toEqual([
      'bypass:disabled',
      'state:get',
      'context:get',
    ])
  })

  test('reads auto gates lazily and preserves detailed rejection output', () => {
    const disabledTrace: string[] = []
    const disabled = run(
      'auto',
      state(),
      dependencies(disabledTrace, {
        isClassifierFeatureEnabled() {
          disabledTrace.push('classifier:enabled')
          return false
        },
      }),
      disabledTrace,
    )
    expect(disabled.result).toEqual({ ok: true })
    expect(disabledTrace).not.toContain('auto:gate')

    const rejectedTrace: string[] = []
    const rejected = run(
      'auto',
      state(),
      dependencies(rejectedTrace, {
        isAutoModeGateEnabled() {
          rejectedTrace.push('auto:gate')
          return false
        },
      }),
      rejectedTrace,
    )
    expect(rejected.result).toEqual({
      ok: false,
      error: 'Cannot set permission mode to auto: unavailable reason',
    })
    expect(rejectedTrace).toEqual([
      'classifier:enabled',
      'auto:gate',
      'auto:reason',
    ])
  })

  test('does not schedule a recheck when transition application fails', () => {
    const trace: string[] = []
    const transitionError = new Error('transition failed')

    expect(() =>
      run(
        'plan',
        state(),
        dependencies(trace, {
          transitionContext() {
            throw transitionError
          },
        }),
        trace,
      ),
    ).toThrow(transitionError)
    expect(trace).not.toContain('recheck:schedule')
  })

  test('depends only on Domain rules and explicit ports', async () => {
    const source = await Bun.file(
      new URL('./handleRemoteControlPermissionMode.ts', import.meta.url),
    ).text()

    expect(source).toContain(
      '../../domain/permissions/remoteControlMode.js',
    )
    expect(source).not.toContain('react')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('setImmediate')
  })
})
