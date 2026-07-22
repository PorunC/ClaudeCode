import { describe, expect, test } from 'bun:test'
import { interactiveRemoteControlSessionRuntime } from './remoteControlSession.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control session Bootstrap composition', () => {
  test('loads one composed production runtime', () => {
    expect(interactiveRemoteControlSessionRuntime.initializeBridge).toBeFunction()
    expect(interactiveRemoteControlSessionRuntime.activate).toBeFunction()
    expect(interactiveRemoteControlSessionRuntime.cleanup).toBeFunction()
  })

  test('preserves positive feature guards and initialization ordering', async () => {
    const composition = await source('./remoteControlSession.ts')
    const bridgeGuard = composition.indexOf("if (feature('BRIDGE_MODE')) {")
    const bridgeImport = composition.indexOf(
      "await import('../bridge/initReplBridge.js')",
    )
    const upgradeImport = composition.indexOf(
      "await import(\n      '../bridge/envLessBridgeConfig.js'",
    )
    const kairosGuard = composition.indexOf("if (feature('KAIROS')) {")
    const assistantImport = composition.indexOf(
      "await import('../assistant/index.js')",
    )
    const optionsCreation = composition.indexOf(
      'request.createOptions(perpetual)',
    )
    const bridgeInitialization = composition.indexOf(
      'await initReplBridge(options)',
    )

    for (const position of [
      bridgeGuard,
      bridgeImport,
      upgradeImport,
      kairosGuard,
      assistantImport,
      optionsCreation,
      bridgeInitialization,
    ]) {
      expect(position).toBeGreaterThanOrEqual(0)
    }
    expect(bridgeGuard).toBeLessThan(bridgeImport)
    expect(bridgeImport).toBeLessThan(upgradeImport)
    expect(upgradeImport).toBeLessThan(kairosGuard)
    expect(kairosGuard).toBeLessThan(assistantImport)
    expect(assistantImport).toBeLessThan(optionsCreation)
    expect(optionsCreation).toBeLessThan(bridgeInitialization)
  })

  test('binds concrete handles, teardown, URLs, messages, and logging', async () => {
    const composition = await source('./remoteControlSession.ts')

    expect(composition).toContain('setSharedHandle: setReplBridgeHandle')
    expect(composition).toContain('teardownHandle: handle => handle.teardown()')
    expect(composition).toContain('getRemoteSessionUrl(')
    expect(composition).toContain('buildBridgeConnectUrl(')
    expect(composition).toContain(
      'createStatusMessage: createBridgeStatusMessage',
    )
    expect(composition).toContain(
      'Please upgrade to the latest version of the Claude mobile app',
    )
    expect(composition).toContain('[bridge:repl] Mirror initialized')
    expect(composition).toContain('[bridge:repl] Hook initialized')
    expect(composition).toContain('[bridge:repl] Hook cleanup')
    expect(composition).toContain('waiting for previous teardown')
    expect(composition).toContain('previous teardown complete')
    expect(composition).toContain('init cancelled during flight')
  })

  test('injects one runtime through launch, resume, REPL, and Hook boundaries', async () => {
    const [launcher, dialogs, repl, resume, hook] = await Promise.all([
      source('../replLauncher.tsx'),
      source('../dialogLaunchers.tsx'),
      source('../screens/REPL.tsx'),
      source('../screens/ResumeConversation.tsx'),
      source('../hooks/useReplBridge.tsx'),
    ])
    const productionProp =
      'remoteControlSessionRuntime={interactiveRemoteControlSessionRuntime}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'remoteControlSessionRuntime={remoteControlSessionRuntime}',
    )
    expect(repl).toContain('remoteControlSessionRuntime')
    expect(hook).toContain(
      'remoteControlSessionRuntime.initializeBridge({',
    )
    expect(hook).toContain('remoteControlSessionRuntime.activate({')
    expect(hook).toContain('remoteControlSessionRuntime.cleanup({')
  })

  test('removes concrete session loading and effects from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain(
      "await import('../bridge/initReplBridge.js')",
    )
    expect(hook).not.toContain('envLessBridgeConfig')
    expect(hook).not.toContain("feature('KAIROS')")
    expect(hook).not.toContain("await import('../assistant/index.js')")
    expect(hook).not.toContain('buildBridgeConnectUrl')
    expect(hook).not.toContain('getRemoteSessionUrl')
    expect(hook).not.toContain('createBridgeStatusMessage')
    expect(hook).not.toContain('setReplBridgeHandle')
    expect(hook).not.toContain('.teardown()')
    expect(hook).not.toContain('Please upgrade to the latest version')
    expect(hook).not.toContain('replBridgePermissionCallbacks:')
    expect(hook).not.toContain('replBridgeSessionUrl:')
    expect(hook).not.toContain('replBridgeConnected: true')
  })
})
