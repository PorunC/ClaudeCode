import { describe, expect, test } from 'bun:test'
import { handleInteractiveRemoteControlModel } from './remoteControlModel.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control model Bootstrap composition', () => {
  test('loads the composed production handler', () => {
    expect(handleInteractiveRemoteControlModel).toBeFunction()
  })

  test('binds the global override and interactive AppState projection', async () => {
    const composition = await source('./remoteControlModel.ts')

    expect(composition).toContain(
      'setModelOverride: setMainLoopModelOverride',
    )
    expect(composition).toContain('state.mainLoopModelForSession')
    expect(composition).toContain('mainLoopModelForSession,')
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
      'handleRemoteControlModel={handleInteractiveRemoteControlModel}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'handleRemoteControlModel={handleRemoteControlModel}',
    )
    expect(repl).toContain('handleRemoteControlModel')
    expect(hook).toContain('handleRemoteControlModel({')
  })

  test('removes model resolution and concrete state writes from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain('setMainLoopModelOverride')
    expect(hook).not.toContain("model === 'default' ? null")
    expect(hook).not.toContain('mainLoopModelForSession: resolved')
  })
})
