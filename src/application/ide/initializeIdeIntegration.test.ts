import { describe, expect, test } from 'bun:test'
import {
  createInitializeIdeIntegrationUseCase,
  type IdeExtensionInstallationStatus,
  type InitializeIdeIntegrationDependencies,
} from './initializeIdeIntegration.js'

type DetectedIde = { name: string }

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

async function flushAsyncWork(): Promise<void> {
  for (let index = 0; index < 6; index++) await Promise.resolve()
}

function unusedCallbacks() {
  return {
    onIdeDetected: (_ide: DetectedIde | null) => {},
    onShowIdeOnboarding: () => {},
    onInstallationComplete: (
      _status: IdeExtensionInstallationStatus | null,
    ) => {},
  }
}

describe('initialize IDE integration application flow', () => {
  test('starts discovery without blocking startup and skips a disabled install gate', async () => {
    const detected = deferred<DetectedIde | null>()
    const events: string[] = []
    const initialize = createInitializeIdeIntegrationUseCase({
      findAvailableIde: () => {
        events.push('find')
        return detected.promise
      },
      isAutoInstallEnabled: () => {
        events.push('gate')
        return false
      },
      getTerminalIdeType: () => {
        throw new Error('terminal lookup should be skipped')
      },
      isIdeExtensionInstalled: async () => {
        throw new Error('installation check should be skipped')
      },
      installIdeExtension: async () => {
        throw new Error('installation should be skipped')
      },
      hasOnboardingBeenShown: () => false,
    })
    let delivered: DetectedIde | null | undefined
    const callbacks = unusedCallbacks()

    await initialize(
      ide => {
        delivered = ide
      },
      null,
      callbacks.onShowIdeOnboarding,
      callbacks.onInstallationComplete,
    )

    expect(events).toEqual(['find', 'gate'])
    expect(delivered).toBeUndefined()

    detected.resolve({ name: 'Cursor' })
    await flushAsyncWork()
    expect(delivered).toEqual({ name: 'Cursor' })
  })

  test('installs an explicit VS Code IDE and preserves callback order', async () => {
    const installationCheck = deferred<boolean>()
    const installation = deferred<IdeExtensionInstallationStatus | null>()
    const pendingDetections: Array<ReturnType<typeof deferred<DetectedIde | null>>> = []
    const events: unknown[] = []
    const status: IdeExtensionInstallationStatus = {
      installed: true,
      error: null,
      installedVersion: '1.2.3',
      ideType: 'cursor',
    }
    const dependencies: InitializeIdeIntegrationDependencies<DetectedIde> = {
      findAvailableIde: () => {
        events.push('find')
        const result = deferred<DetectedIde | null>()
        pendingDetections.push(result)
        return result.promise
      },
      isAutoInstallEnabled: () => {
        events.push('gate')
        return true
      },
      getTerminalIdeType: () => {
        throw new Error('explicit IDE should bypass terminal lookup')
      },
      isIdeExtensionInstalled: async ideType => {
        events.push(['check', ideType])
        return installationCheck.promise
      },
      installIdeExtension: async ideType => {
        events.push(['install', ideType])
        return installation.promise
      },
      hasOnboardingBeenShown: () => {
        events.push('shown?')
        return false
      },
    }
    const initialize = createInitializeIdeIntegrationUseCase(dependencies)

    await initialize(
      ide => events.push(['detected', ide]),
      'cursor',
      () => events.push('onboarding'),
      result => events.push(['complete', result]),
    )
    expect(events).toEqual(['find', 'gate', ['check', 'cursor']])

    installationCheck.resolve(false)
    await flushAsyncWork()
    expect(events).toEqual([
      'find',
      'gate',
      ['check', 'cursor'],
      ['install', 'cursor'],
    ])

    installation.resolve(status)
    await flushAsyncWork()
    expect(events).toEqual([
      'find',
      'gate',
      ['check', 'cursor'],
      ['install', 'cursor'],
      ['complete', status],
      'find',
      'shown?',
      'onboarding',
    ])
    expect(pendingDetections).toHaveLength(2)
  })

  test('normalizes VS Code installation failures without rerunning discovery', async () => {
    let findCount = 0
    let shownChecks = 0
    let completed: IdeExtensionInstallationStatus | null | undefined
    const initialize = createInitializeIdeIntegrationUseCase<DetectedIde>({
      findAvailableIde: async () => {
        findCount++
        return null
      },
      isAutoInstallEnabled: () => true,
      getTerminalIdeType: () => 'vscode',
      isIdeExtensionInstalled: async () => true,
      installIdeExtension: async () => {
        throw new Error('installer failed')
      },
      hasOnboardingBeenShown: () => {
        shownChecks++
        return false
      },
    })
    const callbacks = unusedCallbacks()

    await initialize(
      callbacks.onIdeDetected,
      null,
      callbacks.onShowIdeOnboarding,
      status => {
        completed = status
      },
    )
    await flushAsyncWork()

    expect(completed).toEqual({
      installed: false,
      error: 'installer failed',
      installedVersion: null,
      ideType: 'vscode',
    })
    expect(findCount).toBe(1)
    expect(shownChecks).toBe(0)
  })

  test('checks JetBrains installation without invoking the installer or completion callback', async () => {
    const events: unknown[] = []
    const initialize = createInitializeIdeIntegrationUseCase<DetectedIde>({
      findAvailableIde: async () => null,
      isAutoInstallEnabled: () => true,
      getTerminalIdeType: () => 'intellij',
      isIdeExtensionInstalled: async ideType => {
        events.push(['check', ideType])
        return true
      },
      installIdeExtension: async () => {
        events.push('install')
        return null
      },
      hasOnboardingBeenShown: () => {
        events.push('shown?')
        return false
      },
    })
    const callbacks = unusedCallbacks()

    await initialize(
      callbacks.onIdeDetected,
      null,
      () => events.push('onboarding'),
      () => events.push('complete'),
    )
    await flushAsyncWork()

    expect(events).toEqual([
      ['check', 'intellij'],
      'shown?',
      'onboarding',
    ])
  })

  test('passes through a null installation result without follow-up effects', async () => {
    let findCount = 0
    const events: unknown[] = []
    const initialize = createInitializeIdeIntegrationUseCase<DetectedIde>({
      findAvailableIde: async () => {
        findCount++
        return null
      },
      isAutoInstallEnabled: () => true,
      getTerminalIdeType: () => 'windsurf',
      isIdeExtensionInstalled: async () => false,
      installIdeExtension: async () => null,
      hasOnboardingBeenShown: () => {
        events.push('shown?')
        return false
      },
    })
    const callbacks = unusedCallbacks()

    await initialize(
      callbacks.onIdeDetected,
      null,
      () => events.push('onboarding'),
      status => events.push(['complete', status]),
    )
    await flushAsyncWork()

    expect(events).toEqual([['complete', null]])
    expect(findCount).toBe(1)
  })
})
