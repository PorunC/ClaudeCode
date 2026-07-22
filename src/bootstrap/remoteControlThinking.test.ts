import { describe, expect, test } from 'bun:test'
import { handleInteractiveRemoteControlThinking } from './remoteControlThinking.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control thinking Bootstrap composition', () => {
  test('loads the composed production handler', () => {
    expect(handleInteractiveRemoteControlThinking).toBeFunction()
  })

  test('binds the interactive AppState projection', async () => {
    const composition = await source('./remoteControlThinking.ts')

    expect(composition).toContain('state.thinkingEnabled')
    expect(composition).toContain('thinkingEnabled,')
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
      'handleRemoteControlThinking={handleInteractiveRemoteControlThinking}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'handleRemoteControlThinking={handleRemoteControlThinking}',
    )
    expect(repl).toContain('handleRemoteControlThinking')
    expect(hook).toContain('handleRemoteControlThinking({')
  })

  test('removes thinking projection rules from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain('maxTokens !== null')
    expect(hook).not.toContain('thinkingEnabled: enabled')
  })
})
