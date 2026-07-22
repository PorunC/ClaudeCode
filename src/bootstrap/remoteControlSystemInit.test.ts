import { describe, expect, test } from 'bun:test'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control system/init Bootstrap composition', () => {
  test('owns the established gate, metadata adapters, transport, and logging', async () => {
    const composition = await source('./remoteControlSystemInit.ts')

    expect(composition).toContain("'tengu_bridge_system_init',\n        false")
    expect(composition).toContain('getSlashCommandToolSkills(getCwd())')
    expect(composition).toContain('isCommandSafe: isBridgeSafeCommand')
    expect(composition).toContain(
      'buildMessage: buildRemoteControlSystemInitMessage',
    )
    expect(composition).toContain(
      'sendMessage: sendRemoteControlSystemInitMessage',
    )
    expect(composition).toContain(
      '[bridge:repl] Failed to send system/init:',
    )
  })

  test('injects the publisher through launch, resume, REPL, and Hook boundaries', async () => {
    const [launcher, dialogs, repl, resume, hook] = await Promise.all([
      source('../replLauncher.tsx'),
      source('../dialogLaunchers.tsx'),
      source('../screens/REPL.tsx'),
      source('../screens/ResumeConversation.tsx'),
      source('../hooks/useReplBridge.tsx'),
    ])

    expect(launcher).toContain(
      'publishRemoteControlSystemInit={publishInteractiveRemoteControlSystemInit}',
    )
    expect(dialogs).toContain(
      'publishRemoteControlSystemInit={publishInteractiveRemoteControlSystemInit}',
    )
    expect(resume).toContain(
      'publishRemoteControlSystemInit={publishRemoteControlSystemInit}',
    )
    expect(repl).toContain('publishRemoteControlSystemInit')
    expect(hook).toContain('publishRemoteControlSystemInit({')
  })

  test('removes gate, catalog, SDK construction, and transport from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain('tengu_bridge_system_init')
    expect(hook).not.toContain('getSlashCommandToolSkills')
    expect(hook).not.toContain('isBridgeSafeCommand')
    expect(hook).not.toContain('buildSystemInitMessage')
    expect(hook).not.toContain('writeSdkMessages')
  })
})
