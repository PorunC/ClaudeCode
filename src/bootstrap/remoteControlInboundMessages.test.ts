import { describe, expect, test } from 'bun:test'

async function source(path: string): Promise<string> {
  return (await Bun.file(new URL(path, import.meta.url)).text()).split(
    '//# sourceMappingURL=',
  )[0]!
}

describe('remote control inbound message Bootstrap composition', () => {
  test('owns the established webhook gate and logging semantics', async () => {
    const bootstrapSource = await source('./remoteControlInboundMessages.ts')

    expect(bootstrapSource).toContain(
      "if (feature('KAIROS_GITHUB_WEBHOOKS'))",
    )
    expect(bootstrapSource).toContain(
      'const { sanitizeInboundWebhookContent } = require(',
    )
    expect(bootstrapSource).toContain("'../bridge/webhookSanitizer.js'")
    expect(bootstrapSource).toContain(
      '[bridge:repl] Injecting inbound user message: ${preview}${uuid ? ` uuid=${uuid}` : \'\'}',
    )
    expect(bootstrapSource).toContain(
      '[bridge:repl] handleInboundMessage failed: ${error}',
    )
  })

  test('injects one handler through launch, resume, REPL, and Hook boundaries', async () => {
    const [launcherSource, dialogsSource, resumeSource, replSource, hookSource] =
      await Promise.all([
        source('../replLauncher.tsx'),
        source('../dialogLaunchers.tsx'),
        source('../screens/ResumeConversation.tsx'),
        source('../screens/REPL.tsx'),
        source('../hooks/useReplBridge.tsx'),
      ])
    const handlerProp =
      'handleRemoteControlInboundMessage={handleInteractiveRemoteControlInboundMessage}'

    expect(launcherSource).toContain(handlerProp)
    expect(dialogsSource).toContain(handlerProp)
    expect(resumeSource).toContain(
      'handleRemoteControlInboundMessage={handleRemoteControlInboundMessage}',
    )
    expect(replSource).toContain(
      'mainLoopModel, createRemoteControlPermissionRuntime, handleRemoteControlInboundMessage, publishRemoteControlSystemInit, handleRemoteControlPermissionMode, handleRemoteControlModel, handleRemoteControlThinking, handleRemoteControlStateChange, remoteControlFailureRuntime, remoteControlSessionRuntime)',
    )
    expect(hookSource).toContain(
      'onInboundMessage: handleRemoteControlInboundMessage',
    )
  })

  test('removes protocol parsing, attachment IO, sanitization, and queue writes from UI', async () => {
    const [hookSource, replSource, resumeSource] = await Promise.all([
      source('../hooks/useReplBridge.tsx'),
      source('../screens/REPL.tsx'),
      source('../screens/ResumeConversation.tsx'),
    ])

    for (const uiSource of [hookSource, replSource, resumeSource]) {
      expect(uiSource).not.toContain('extractInboundMessageFields')
      expect(uiSource).not.toContain('inboundAttachments')
      expect(uiSource).not.toContain('sanitizeInboundWebhookContent')
      expect(uiSource).not.toContain("feature('KAIROS_GITHUB_WEBHOOKS')")
    }
    expect(hookSource).not.toContain('messageQueueManager')
  })
})
