import { describe, expect, test } from 'bun:test'
import {
  sendNotification,
  type NotificationMethodMetadata,
  type NotificationOptions,
  type SendNotificationDependencies,
  type TerminalNotificationPort,
} from './sendNotification.js'

const notification: NotificationOptions = {
  message: 'Ready for input',
  notificationType: 'idle_prompt',
}

function createHarness(overrides?: {
  channel?: string
  terminalName?: string | null
  appleBellDisabled?: boolean
  failDelivery?: keyof TerminalNotificationPort
}): {
  dependencies: SendNotificationDependencies
  terminal: TerminalNotificationPort
  deliveries: Array<{ method: string; options?: unknown }>
  metadata: NotificationMethodMetadata[]
  order: string[]
} {
  const deliveries: Array<{ method: string; options?: unknown }> = []
  const metadata: NotificationMethodMetadata[] = []
  const order: string[] = []

  function deliver(
    method: keyof TerminalNotificationPort,
    options?: unknown,
  ): void {
    order.push(method)
    if (overrides?.failDelivery === method) {
      throw new Error(`${method} failed`)
    }
    deliveries.push({ method, options })
  }

  const dependencies: SendNotificationDependencies = {
    getPreferredChannel() {
      order.push('getPreferredChannel')
      return overrides?.channel ?? 'iterm2'
    },
    async executeHooks() {
      order.push('executeHooks')
    },
    getTerminal() {
      order.push('getTerminal')
      return overrides?.terminalName ?? 'test-terminal'
    },
    async isAppleTerminalBellDisabled() {
      order.push('isAppleTerminalBellDisabled')
      return overrides?.appleBellDisabled ?? false
    },
    generateKittyId() {
      order.push('generateKittyId')
      return 4321
    },
    recordMethodUsed(event) {
      order.push('recordMethodUsed')
      metadata.push(event)
    },
  }
  const terminal: TerminalNotificationPort = {
    notifyITerm2: options => deliver('notifyITerm2', options),
    notifyKitty: options => deliver('notifyKitty', options),
    notifyGhostty: options => deliver('notifyGhostty', options),
    notifyBell: () => deliver('notifyBell'),
  }

  return { dependencies, terminal, deliveries, metadata, order }
}

describe('notification application flow', () => {
  test('reads configuration, awaits hooks, delivers, then records analytics', async () => {
    const harness = createHarness({ channel: 'iterm2' })

    await sendNotification(
      harness.dependencies,
      notification,
      harness.terminal,
    )

    expect(harness.order).toEqual([
      'getPreferredChannel',
      'executeHooks',
      'notifyITerm2',
      'getTerminal',
      'recordMethodUsed',
    ])
    expect(harness.metadata).toEqual([
      {
        configuredChannel: 'iterm2',
        methodUsed: 'iterm2',
        terminal: 'test-terminal',
      },
    ])
  })

  test('preserves every configured-channel route and fallback', async () => {
    const cases = [
      ['iterm2', ['notifyITerm2'], 'iterm2'],
      [
        'iterm2_with_bell',
        ['notifyITerm2', 'notifyBell'],
        'iterm2_with_bell',
      ],
      ['kitty', ['notifyKitty'], 'kitty'],
      ['ghostty', ['notifyGhostty'], 'ghostty'],
      ['terminal_bell', ['notifyBell'], 'terminal_bell'],
      ['notifications_disabled', [], 'disabled'],
      ['restored_unknown_channel', [], 'none'],
    ] as const

    for (const [channel, deliveryMethods, methodUsed] of cases) {
      const harness = createHarness({ channel })
      await sendNotification(
        harness.dependencies,
        notification,
        harness.terminal,
      )

      expect(harness.deliveries.map(call => call.method)).toEqual(
        deliveryMethods,
      )
      expect(harness.metadata[0]?.methodUsed).toBe(methodUsed)
    }
  })

  test('adds the default title and generated Kitty identifier only where required', async () => {
    const kitty = createHarness({ channel: 'kitty' })
    await sendNotification(kitty.dependencies, notification, kitty.terminal)
    expect(kitty.deliveries).toEqual([
      {
        method: 'notifyKitty',
        options: { ...notification, title: 'Claude Code', id: 4321 },
      },
    ])

    const ghostty = createHarness({ channel: 'ghostty' })
    await sendNotification(
      ghostty.dependencies,
      { ...notification, title: '' },
      ghostty.terminal,
    )
    expect(ghostty.deliveries[0]?.options).toEqual({
      ...notification,
      title: 'Claude Code',
    })
  })

  test('preserves automatic terminal selection and Apple bell policy', async () => {
    const cases = [
      ['iTerm.app', false, ['notifyITerm2'], 'iterm2'],
      ['kitty', false, ['notifyKitty'], 'kitty'],
      ['ghostty', false, ['notifyGhostty'], 'ghostty'],
      ['Apple_Terminal', true, ['notifyBell'], 'terminal_bell'],
      ['Apple_Terminal', false, [], 'no_method_available'],
      ['xterm', false, [], 'no_method_available'],
    ] as const

    for (const [terminalName, bellDisabled, deliveryMethods, methodUsed] of cases) {
      const harness = createHarness({
        channel: 'auto',
        terminalName,
        appleBellDisabled: bellDisabled,
      })
      await sendNotification(
        harness.dependencies,
        notification,
        harness.terminal,
      )

      expect(harness.deliveries.map(call => call.method)).toEqual(
        deliveryMethods,
      )
      expect(harness.metadata[0]?.methodUsed).toBe(methodUsed)
      expect(
        harness.order.filter(step => step === 'isAppleTerminalBellDisabled'),
      ).toHaveLength(terminalName === 'Apple_Terminal' ? 1 : 0)
    }
  })

  test('converts explicit delivery failures to error analytics', async () => {
    const harness = createHarness({
      channel: 'terminal_bell',
      failDelivery: 'notifyBell',
    })

    await sendNotification(
      harness.dependencies,
      notification,
      harness.terminal,
    )

    expect(harness.metadata[0]?.methodUsed).toBe('error')
  })

  test('preserves the automatic-channel rejection boundary', async () => {
    const harness = createHarness({
      channel: 'auto',
      terminalName: 'iTerm.app',
      failDelivery: 'notifyITerm2',
    })

    await expect(
      sendNotification(
        harness.dependencies,
        notification,
        harness.terminal,
      ),
    ).rejects.toThrow('notifyITerm2 failed')
    expect(harness.metadata).toEqual([])
  })

  test('stops before delivery and analytics when a hook rejects', async () => {
    const harness = createHarness()
    harness.dependencies.executeHooks = async () => {
      throw new Error('hook failed')
    }

    await expect(
      sendNotification(
        harness.dependencies,
        notification,
        harness.terminal,
      ),
    ).rejects.toThrow('hook failed')
    expect(harness.deliveries).toEqual([])
    expect(harness.metadata).toEqual([])
  })
})
