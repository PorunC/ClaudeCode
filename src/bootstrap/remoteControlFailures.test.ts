import { describe, expect, test } from 'bun:test'
import { interactiveRemoteControlFailureRuntime } from './remoteControlFailures.js'

async function source(path: string): Promise<string> {
  return (
    await Bun.file(new URL(path, import.meta.url)).text()
  ).split('//# sourceMappingURL=')[0]!
}

describe('remote control failure Bootstrap composition', () => {
  test('creates fresh supervisors through one composed runtime', () => {
    const first = interactiveRemoteControlFailureRuntime.createSupervisor()
    const second = interactiveRemoteControlFailureRuntime.createSupervisor()

    expect(first).not.toBe(second)
    expect(first.getInitializationDecision()).toEqual({ type: 'attempt' })
    expect(second.getInitializationDecision()).toEqual({ type: 'attempt' })
  })

  test('binds retry limits, timers, messages, formatting, and exact output', async () => {
    const composition = await source('./remoteControlFailures.ts')

    expect(composition).toContain(
      'maxConsecutiveFailures: REMOTE_CONTROL_MAX_CONSECUTIVE_FAILURES',
    )
    expect(composition).toContain(
      'setTimeout(callback, REMOTE_CONTROL_FAILURE_DISMISS_MS)',
    )
    expect(composition).toContain('cancelDismiss: clearTimeout')
    expect(composition).toContain('formatError: errorMessage')
    expect(composition).toContain('createSystemMessage(')
    expect(composition).toContain(
      'disabled after repeated failures · restart to retry',
    )
    expect(composition).toContain('check debug logs for details')
    expect(composition).toContain(
      'Remote Control failed to connect: ${message}',
    )
    expect(composition).toContain(
      'consecutive init failures, not retrying this session',
    )
    expect(composition).toContain(
      'Init returned null (precondition or session creation failed)',
    )
    expect(composition).toContain('Init failed: ${message}')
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
      'remoteControlFailureRuntime={interactiveRemoteControlFailureRuntime}'

    expect(launcher).toContain(productionProp)
    expect(dialogs).toContain(productionProp)
    expect(resume).toContain(
      'remoteControlFailureRuntime={remoteControlFailureRuntime}',
    )
    expect(repl).toContain('remoteControlFailureRuntime')
    expect(hook).toContain('remoteControlFailureRuntime.shouldStopForFuse({')
    expect(hook).toContain('remoteControlFailureRuntime.handleUnavailable({')
    expect(hook).toContain('remoteControlFailureRuntime.handleThrown({')
  })

  test('removes retry policy, timers, formatting, and warnings from the Hook', async () => {
    const hook = await source('../hooks/useReplBridge.tsx')

    expect(hook).not.toContain('createRemoteControlFailureSupervisor')
    expect(hook).not.toContain('failureSupervisor?.getInitializationDecision')
    expect(hook).not.toContain('failureSupervisor?.recordFailure')
    expect(hook).not.toContain('failureSupervisor?.recordSuccess')
    expect(hook).not.toContain('failureSupervisor?.scheduleDismiss')
    expect(hook).not.toContain('failureSupervisor?.clearDismiss')
    expect(hook).not.toContain('setTimeout(')
    expect(hook).not.toContain('clearTimeout')
    expect(hook).not.toContain('errorMessage(')
    expect(hook).not.toContain('createSystemMessage(')
    expect(hook).not.toContain('check debug logs for details')
    expect(hook).not.toContain('disabled after repeated failures')
  })
})
