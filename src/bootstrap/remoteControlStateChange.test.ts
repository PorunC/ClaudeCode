import { describe, expect, test } from 'bun:test'
import { handleInteractiveRemoteControlStateChange } from './remoteControlStateChange.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control state-change Bootstrap composition', () => {
  test('loads the composed production handler', () => {
    expect(handleInteractiveRemoteControlStateChange).toBeFunction()
  })

  test('binds concrete connect and session URL adapters', async () => {
    const composition = await source('./remoteControlStateChange.ts')

    expect(composition).toContain('buildBridgeConnectUrl(')
    expect(composition).toContain('target.environmentId')
    expect(composition).toContain('getRemoteSessionUrl(')
    expect(composition).toContain('target.bridgeSessionId')
  })

  test('injects one handler through launch, resume, REPL, and Hook boundaries', async () => {
    const [launcher, dialogs, repl, resume, hook] = await Promise.all([
      source('../replLauncher.tsx'),
      source('../dialogLaunchers.tsx'),
      source('../screens/REPL.tsx'),
      source('../screens/ResumeConversation.tsx'),
      source('../hooks/useReplBridge.tsx'),
    ])
    const productionProp =
      'handleRemoteControlStateChange={handleInteractiveRemoteControlStateChange}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'handleRemoteControlStateChange={handleRemoteControlStateChange}',
    )
    expect(repl).toContain('handleRemoteControlStateChange')
    expect(hook).toContain('handleRemoteControlStateChange({')
  })

  test('removes lifecycle branching and Domain projection from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain('function handleStateChange(')
    expect(hook).not.toContain('projectRemoteControlState')
    expect(hook).not.toContain("case 'ready':")
    expect(hook).not.toContain("case 'connected':")
    expect(hook).not.toContain("case 'reconnecting':")
    expect(hook).not.toContain("case 'failed':")
  })
})
