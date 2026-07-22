import { describe, expect, test } from 'bun:test'
import {
  createRemoteControlMessageForwarder,
  type RemoteControlMessageForwarderDependencies,
} from './remoteControlMessageForwarder.js'

type Handle = { id: string }
type Message = { id: string; forwardable: boolean }

function createHarness(
  overrides: Partial<
    RemoteControlMessageForwarderDependencies<Handle, Message>
  > = {},
) {
  const trace: string[] = []
  let handle: Handle | null = null
  let messages: Message[] = []
  const writes: Message[][] = []
  const dependencies: RemoteControlMessageForwarderDependencies<
    Handle,
    Message
  > = {
    getHandle: () => {
      trace.push(`handle:${handle?.id ?? 'none'}`)
      return handle
    },
    getMessages: () => messages,
    isForwardable: message => message.forwardable,
    writeMessages: (activeHandle, pending) => {
      trace.push(
        `write:${activeHandle.id}:${pending.map(message => message.id).join(',')}`,
      )
      writes.push(pending)
    },
    sendResult: activeHandle => trace.push(`result:${activeHandle.id}`),
    ...overrides,
  }

  return {
    forwarder: createRemoteControlMessageForwarder(dependencies),
    trace,
    writes,
    setHandle(nextHandle: Handle | null) {
      handle = nextHandle
    },
    setMessages(nextMessages: Message[]) {
      messages = nextMessages
    },
  }
}

describe('remote control message forwarder Application flow', () => {
  test('marks initial messages and forwards only later eligible messages', () => {
    const harness = createHarness()
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([
      { id: 'initial-user', forwardable: true },
      { id: 'initial-progress', forwardable: false },
    ])
    harness.forwarder.markCurrentMessagesForwarded()
    harness.setMessages([
      { id: 'initial-user', forwardable: true },
      { id: 'initial-progress', forwardable: false },
      { id: 'new-progress', forwardable: false },
      { id: 'new-assistant', forwardable: true },
      { id: 'new-user', forwardable: true },
    ])

    harness.forwarder.forwardMessages()

    expect(harness.writes).toEqual([
      [
        { id: 'new-assistant', forwardable: true },
        { id: 'new-user', forwardable: true },
      ],
    ])
  })

  test('does not advance the cursor while no bridge handle exists', () => {
    const harness = createHarness()
    harness.setMessages([{ id: 'waiting', forwardable: true }])

    harness.forwarder.forwardMessages()
    harness.setHandle({ id: 'bridge' })
    harness.forwarder.forwardMessages()

    expect(harness.trace).toEqual([
      'handle:none',
      'handle:bridge',
      'write:bridge:waiting',
    ])
  })

  test('advances past ineligible messages without issuing an empty write', () => {
    const harness = createHarness()
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([{ id: 'progress', forwardable: false }])

    harness.forwarder.forwardMessages()
    harness.setMessages([
      { id: 'progress', forwardable: false },
      { id: 'assistant', forwardable: true },
    ])
    harness.forwarder.forwardMessages()

    expect(harness.writes).toEqual([
      [{ id: 'assistant', forwardable: true }],
    ])
  })

  test('clamps the cursor after compaction before forwarding later messages', () => {
    const clamps: string[] = []
    const harness = createHarness({
      onCursorClamped: (lastIndex, messageCount) =>
        clamps.push(`${lastIndex}:${messageCount}`),
    })
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([
      { id: 'one', forwardable: true },
      { id: 'two', forwardable: true },
      { id: 'three', forwardable: true },
    ])
    harness.forwarder.markCurrentMessagesForwarded()

    harness.setMessages([{ id: 'compacted', forwardable: true }])
    harness.forwarder.forwardMessages()
    harness.setMessages([
      { id: 'compacted', forwardable: true },
      { id: 'after-compaction', forwardable: true },
    ])
    harness.forwarder.forwardMessages()

    expect(harness.writes).toEqual([
      [{ id: 'after-compaction', forwardable: true }],
    ])
    expect(clamps).toEqual(['3:1'])
  })

  test('accepts an explicit initial count and can reset before a later connection', () => {
    const harness = createHarness()
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([
      { id: 'initial', forwardable: true },
      { id: 'during-init', forwardable: true },
    ])
    harness.forwarder.markCurrentMessagesForwarded(1)
    harness.forwarder.forwardMessages()
    harness.forwarder.reset()
    harness.forwarder.forwardMessages()

    expect(harness.writes).toEqual([
      [{ id: 'during-init', forwardable: true }],
      [
        { id: 'initial', forwardable: true },
        { id: 'during-init', forwardable: true },
      ],
    ])
  })

  test('forwards pending messages before sending the turn result', () => {
    const harness = createHarness()
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([{ id: 'assistant', forwardable: true }])

    harness.forwarder.completeTurn()

    expect(harness.trace).toEqual([
      'handle:bridge',
      'write:bridge:assistant',
      'handle:bridge',
      'result:bridge',
    ])
  })

  test('can send a result without forwarding another message batch', () => {
    const harness = createHarness()
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([{ id: 'assistant', forwardable: true }])
    harness.forwarder.markCurrentMessagesForwarded()

    harness.forwarder.sendResult()

    expect(harness.trace).toEqual(['handle:bridge', 'result:bridge'])
    expect(harness.writes).toEqual([])
  })

  test('re-reads the active handle before sending the turn result', () => {
    const trace: string[] = []
    const firstHandle = { id: 'first' }
    const secondHandle = { id: 'second' }
    let handle: Handle | null = firstHandle
    const forwarder = createRemoteControlMessageForwarder<Handle, Message>({
      getHandle: () => handle,
      getMessages: () => [{ id: 'assistant', forwardable: true }],
      isForwardable: message => message.forwardable,
      writeMessages: activeHandle => {
        trace.push(`write:${activeHandle.id}`)
        handle = secondHandle
      },
      sendResult: activeHandle => trace.push(`result:${activeHandle.id}`),
    })

    forwarder.completeTurn()

    expect(trace).toEqual(['write:first', 'result:second'])
  })

  test('advances the cursor but does not send a result when forwarding fails', () => {
    const failure = new Error('write failed')
    let writeAttempts = 0
    let writeFails = true
    let resultSent = false
    const harness = createHarness({
      writeMessages: () => {
        writeAttempts += 1
        if (writeFails) throw failure
      },
      sendResult: () => {
        resultSent = true
      },
    })
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([{ id: 'assistant', forwardable: true }])

    expect(() => harness.forwarder.completeTurn()).toThrow(failure)
    expect(resultSent).toBeFalse()

    writeFails = false
    harness.forwarder.forwardMessages()
    expect(writeAttempts).toBe(1)
  })

  test('lets result delivery failures propagate after forwarding', () => {
    const failure = new Error('result failed')
    const harness = createHarness({
      sendResult: () => {
        throw failure
      },
    })
    harness.setHandle({ id: 'bridge' })
    harness.setMessages([{ id: 'assistant', forwardable: true }])

    expect(() => harness.forwarder.completeTurn()).toThrow(failure)
    expect(harness.writes).toEqual([
      [{ id: 'assistant', forwardable: true }],
    ])
  })

  test('does nothing when completing a turn without a handle', () => {
    const harness = createHarness()
    harness.setMessages([{ id: 'assistant', forwardable: true }])

    harness.forwarder.completeTurn()

    expect(harness.trace).toEqual(['handle:none', 'handle:none'])
    expect(harness.writes).toEqual([])
  })

  test('keeps CLI, concrete bridge, runtime, and SDK dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./remoteControlMessageForwarder.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })

  test('removes cursor ownership and direct forwarding flow from print', async () => {
    const [printSource, bootstrapSource] = await Promise.all([
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../bootstrap/headlessRemoteControl.ts', import.meta.url),
      ).text(),
    ])

    expect(bootstrapSource).toContain('createRemoteControlMessageForwarder({')
    expect(printSource).toContain(
      'remoteControlRuntime.forwardMessages()',
    )
    expect(printSource).toContain('remoteControlRuntime.completeTurn()')
    expect(printSource).not.toContain('bridgeLastForwardedIndex')
    expect(printSource).not.toContain('function forwardMessagesToBridge')
  })

  test('supports the interactive hook without retaining a second cursor', async () => {
    const [hookSource, sessionSource] = await Promise.all([
      Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('./remoteControlSessionLifecycle.ts', import.meta.url),
      ).text(),
    ]).then(sources =>
      sources.map(source => source.split('//# sourceMappingURL=')[0]!),
    )

    expect(hookSource).toContain('createRemoteControlMessageForwarder')
    expect(hookSource).toContain(
      'markMessagesForwarded: count => messageForwarder?.markCurrentMessagesForwarded(count)',
    )
    expect(sessionSource).toContain(
      'request.markMessagesForwarded(request.initialMessageCount)',
    )
    expect(hookSource).toContain('messageForwarder?.forwardMessages()')
    expect(hookSource).toContain('messageForwarder?.sendResult()')
    expect(hookSource).toContain(
      "if (feature('BRIDGE_MODE') && !messageForwarderRef.current)",
    )
    expect(hookSource).not.toContain('lastWrittenIndexRef')
  })
})
