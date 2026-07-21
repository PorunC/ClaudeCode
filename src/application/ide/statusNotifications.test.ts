import { describe, expect, test } from 'bun:test'
import {
  createIdeStatusNotificationUseCases,
  type IdeStatusNotificationDependencies,
} from './statusNotifications.js'

type Runtime = {
  remote?: boolean
  supportedTerminal?: boolean
  hintShownCount?: number
  ideNames?: string[]
}

function createRuntime(runtime: Runtime) {
  const events: string[] = []
  const dependencies: IdeStatusNotificationDependencies = {
    isRemoteMode: () => {
      events.push('remote')
      return runtime.remote ?? false
    },
    isSupportedTerminal: () => {
      events.push('terminal')
      return runtime.supportedTerminal ?? false
    },
    getHintShownCount: () => {
      events.push('count')
      return runtime.hintShownCount ?? 0
    },
    detectIdes: async () => {
      events.push('detect')
      return (runtime.ideNames ?? []).map(name => ({ name }))
    },
    incrementHintShownCount: () => {
      events.push('increment')
    },
  }
  return {
    events,
    useCases: createIdeStatusNotificationUseCases(dependencies),
  }
}

describe('IDE status notification application flow', () => {
  test('preserves remote, removal, session, and count short circuits', () => {
    const remote = createRuntime({ remote: true })
    const terminal = createRuntime({ supportedTerminal: true })
    const shown = createRuntime({})
    const limited = createRuntime({ hintShownCount: 5 })

    expect(
      remote.useCases.getHintAction({
        ideStatus: null,
        showJetBrainsInfo: false,
        hasShownHint: false,
      }),
    ).toBe('none')
    expect(remote.events).toEqual(['remote'])

    expect(
      terminal.useCases.getHintAction({
        ideStatus: null,
        showJetBrainsInfo: false,
        hasShownHint: false,
      }),
    ).toBe('remove')
    expect(terminal.events).toEqual(['remote', 'terminal'])

    expect(
      shown.useCases.getHintAction({
        ideStatus: null,
        showJetBrainsInfo: false,
        hasShownHint: true,
      }),
    ).toBe('none')
    expect(shown.events).toEqual(['remote', 'terminal'])

    expect(
      limited.useCases.getHintAction({
        ideStatus: null,
        showJetBrainsInfo: false,
        hasShownHint: false,
      }),
    ).toBe('none')
    expect(limited.events).toEqual(['remote', 'terminal', 'count'])
  })

  test('schedules an eligible hint after the established reads', () => {
    const runtime = createRuntime({ hintShownCount: 4 })

    expect(
      runtime.useCases.getHintAction({
        ideStatus: null,
        showJetBrainsInfo: false,
        hasShownHint: false,
      }),
    ).toBe('schedule')
    expect(runtime.events).toEqual(['remote', 'terminal', 'count'])
  })

  test('suppresses every status notification in remote mode', () => {
    const runtime = createRuntime({ remote: true })

    expect(
      runtime.useCases.getDisconnectedAction({
        ideStatus: 'disconnected',
        ideName: 'VS Code',
        showIDEInstallError: false,
        showJetBrainsInfo: false,
      }),
    ).toBe('none')
    expect(runtime.useCases.getJetBrainsAction(true)).toBe('none')
    expect(runtime.useCases.getInstallErrorAction(true)).toBe('none')
    expect(runtime.events).toEqual(['remote', 'remote', 'remote'])
  })

  test('delegates local status notification decisions', () => {
    const runtime = createRuntime({})

    expect(
      runtime.useCases.getDisconnectedAction({
        ideStatus: 'disconnected',
        ideName: 'VS Code',
        showIDEInstallError: false,
        showJetBrainsInfo: false,
      }),
    ).toBe('show')
    expect(runtime.useCases.getJetBrainsAction(false)).toBe('remove')
    expect(runtime.useCases.getInstallErrorAction('failed')).toBe('show')
  })

  test('maps the first detected IDE and records a displayed hint', async () => {
    const runtime = createRuntime({ ideNames: ['Cursor', 'VS Code'] })

    await expect(runtime.useCases.findHintIdeName()).resolves.toBe(
      'Cursor',
    )
    runtime.useCases.recordHintShown()

    expect(runtime.events).toEqual(['detect', 'increment'])
  })
})
