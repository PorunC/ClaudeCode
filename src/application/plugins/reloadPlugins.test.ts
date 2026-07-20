import { describe, expect, test } from 'bun:test'
import {
  createReloadPluginsUseCase,
  type ReloadPluginsDependencies,
  type ReloadPluginsSummary,
} from './reloadPlugins.js'

type SetState = (value: string) => void
type Result = ReloadPluginsSummary & { details: string }

const refreshedResult: Result = {
  enabled_count: 2,
  disabled_count: 1,
  command_count: 3,
  agent_count: 4,
  hook_count: 5,
  mcp_count: 6,
  lsp_count: 7,
  error_count: 0,
  details: 'preserved for SDK callers',
}

function createDependencies(
  events: unknown[],
  options: { shouldSynchronize: () => boolean; applied?: boolean },
): ReloadPluginsDependencies<SetState, Result> {
  return {
    shouldSynchronizeUserSettings: () => {
      events.push('gate')
      return options.shouldSynchronize()
    },
    synchronizeUserSettings: async () => {
      events.push('synchronize')
      return options.applied ?? false
    },
    notifyUserSettingsChanged: () => {
      events.push('notify')
    },
    refreshPlugins: async setState => {
      events.push(['refresh', setState])
      return refreshedResult
    },
  }
}

describe('reload plugins application flow', () => {
  test('refreshes immediately when settings synchronization is not required', async () => {
    const events: unknown[] = []
    const setState: SetState = () => {}
    const reload = createReloadPluginsUseCase(
      createDependencies(events, { shouldSynchronize: () => false }),
    )

    expect(await reload(setState)).toBe(refreshedResult)
    expect(events).toEqual(['gate', ['refresh', setState]])
  })

  test('does not notify when remote settings produced no local change', async () => {
    const events: unknown[] = []
    const setState: SetState = () => {}
    const reload = createReloadPluginsUseCase(
      createDependencies(events, {
        shouldSynchronize: () => true,
        applied: false,
      }),
    )

    await reload(setState)
    expect(events).toEqual([
      'gate',
      'synchronize',
      ['refresh', setState],
    ])
  })

  test('notifies settings subscribers before refreshing applied changes', async () => {
    const events: unknown[] = []
    const setState: SetState = () => {}
    const reload = createReloadPluginsUseCase(
      createDependencies(events, {
        shouldSynchronize: () => true,
        applied: true,
      }),
    )

    await reload(setState)
    expect(events).toEqual([
      'gate',
      'synchronize',
      'notify',
      ['refresh', setState],
    ])
  })

  test('evaluates the synchronization policy for every invocation', async () => {
    const events: unknown[] = []
    let shouldSynchronize = false
    const reload = createReloadPluginsUseCase(
      createDependencies(events, {
        shouldSynchronize: () => shouldSynchronize,
        applied: true,
      }),
    )

    await reload(() => {})
    shouldSynchronize = true
    await reload(() => {})
    expect(events.filter(event => event === 'gate')).toHaveLength(2)
    expect(events.filter(event => event === 'synchronize')).toHaveLength(1)
    expect(events.filter(event => event === 'notify')).toHaveLength(1)
  })

  test('preserves synchronization failures and does not start plugin refresh', async () => {
    const error = new Error('settings unavailable')
    let refreshed = false
    const reload = createReloadPluginsUseCase<SetState, Result>({
      shouldSynchronizeUserSettings: () => true,
      synchronizeUserSettings: async () => {
        throw error
      },
      notifyUserSettingsChanged: () => {},
      refreshPlugins: async () => {
        refreshed = true
        return refreshedResult
      },
    })

    await expect(reload(() => {})).rejects.toBe(error)
    expect(refreshed).toBe(false)
  })
})
