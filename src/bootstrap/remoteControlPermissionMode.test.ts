import { describe, expect, test } from 'bun:test'
import { handleInteractiveRemoteControlPermissionMode } from './remoteControlPermissionMode.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control permission-mode Bootstrap composition', () => {
  test('loads the composed production handler', () => {
    expect(handleInteractiveRemoteControlPermissionMode).toBeFunction()
  })

  test('owns gates, concrete transition, notification, and queue rechecks', async () => {
    const composition = await source('./remoteControlPermissionMode.ts')

    expect(composition).toContain("feature('TRANSCRIPT_CLASSIFIER')")
    expect(composition).toContain(
      'isBypassDisabled: isBypassPermissionsModeDisabled',
    )
    expect(composition).toContain('isAutoModeGateEnabled,')
    expect(composition).toContain('getAutoModeUnavailableReason()')
    expect(composition).toContain('getAutoModeUnavailableNotification(reason)')
    expect(composition).toContain('transitionPermissionMode(')
    expect(composition).toContain('setImmediate(() =>')
    expect(composition).toContain('item.recheckPermission()')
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
      'handleRemoteControlPermissionMode={handleInteractiveRemoteControlPermissionMode}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'handleRemoteControlPermissionMode={handleRemoteControlPermissionMode}',
    )
    expect(repl).toContain('handleRemoteControlPermissionMode')
    expect(hook).toContain('return handleRemoteControlPermissionMode({')
  })

  test('removes permission policy, transition, and scheduling from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain("feature('TRANSCRIPT_CLASSIFIER')")
    expect(hook).not.toContain('isBypassPermissionsModeDisabled')
    expect(hook).not.toContain('isAutoModeGateEnabled')
    expect(hook).not.toContain('getAutoModeUnavailableReason')
    expect(hook).not.toContain('getAutoModeUnavailableNotification')
    expect(hook).not.toContain('transitionPermissionMode')
    expect(hook).not.toContain('getLeaderToolUseConfirmQueue')
    expect(hook).not.toContain('setImmediate')
  })
})
