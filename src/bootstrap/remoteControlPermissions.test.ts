import { describe, expect, test } from 'bun:test'
import { createInteractiveRemoteControlPermissionRuntime } from './remoteControlPermissions.js'

async function source(path: string): Promise<string> {
  return (await Bun.file(new URL(path, import.meta.url)).text()).split(
    '//# sourceMappingURL=',
  )[0]!
}

describe('interactive remote control permission Bootstrap composition', () => {
  test('creates a fresh composed runtime for each bridge initialization', () => {
    const first = createInteractiveRemoteControlPermissionRuntime()
    const second = createInteractiveRemoteControlPermissionRuntime()

    expect(first).not.toBe(second)
    expect(first.handleResponse).toBeFunction()
    expect(first.createCallbacks).toBeFunction()
  })

  test('owns router, transport, and missing-response logging composition', async () => {
    const bootstrapSource = await source('./remoteControlPermissions.ts')

    expect(bootstrapSource).toContain(
      'createRemoteControlPermissionResponseRouter<RemoteControlPermissionResponse>({',
    )
    expect(bootstrapSource).toContain(
      'createRemoteControlPermissionTransport({',
    )
    expect(bootstrapSource).toContain(
      '[bridge:repl] No handler for control_response request_id=${requestId}',
    )
  })

  test('injects the runtime factory through both interactive launch paths', async () => {
    const [launcherSource, dialogsSource, resumeSource, replSource] =
      await Promise.all([
        source('../replLauncher.tsx'),
        source('../dialogLaunchers.tsx'),
        source('../screens/ResumeConversation.tsx'),
        source('../screens/REPL.tsx'),
      ])
    const factoryProp =
      'createRemoteControlPermissionRuntime={createInteractiveRemoteControlPermissionRuntime}'

    expect(launcherSource).toContain(factoryProp)
    expect(dialogsSource).toContain(factoryProp)
    expect(resumeSource).toContain(
      'createRemoteControlPermissionRuntime={createRemoteControlPermissionRuntime}',
    )
    expect(replSource).toContain(
      'useReplBridge(messages, setMessages, abortControllerRef, commands, mainLoopModel, createRemoteControlPermissionRuntime, handleRemoteControlInboundMessage, publishRemoteControlSystemInit, handleRemoteControlPermissionMode, handleRemoteControlModel, handleRemoteControlThinking, handleRemoteControlStateChange, remoteControlFailureRuntime, remoteControlSessionRuntime)',
    )
  })

  test('keeps concrete permission composition out of Presentation and its port pure', async () => {
    const [portSource, hookSource, replSource, resumeSource] =
      await Promise.all([
        source('../application/ports/remoteControlPermissions.ts'),
        source('../hooks/useReplBridge.tsx'),
        source('../screens/REPL.tsx'),
        source('../screens/ResumeConversation.tsx'),
      ])

    expect(portSource).not.toContain('bridge/')
    expect(portSource).not.toContain('infrastructure/')
    expect(portSource).not.toContain('SDKControl')
    expect(portSource).not.toContain('react')
    expect(portSource).not.toContain('Bun.')
    expect(portSource).not.toContain('process.')
    expect(hookSource).toContain(
      "from '../application/ports/remoteControlPermissions.js'",
    )
    expect(hookSource).not.toContain(
      'infrastructure/bridge/remoteControlPermissionTransport',
    )
    expect(hookSource).not.toContain(
      'createRemoteControlPermissionResponseRouter',
    )
    expect(replSource).not.toContain(
      'infrastructure/bridge/remoteControlPermissionTransport',
    )
    expect(resumeSource).not.toContain(
      'infrastructure/bridge/remoteControlPermissionTransport',
    )
  })
})
