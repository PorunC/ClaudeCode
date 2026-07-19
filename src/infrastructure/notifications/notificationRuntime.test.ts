import { describe, expect, test } from 'bun:test'
import { generateKittyNotificationId } from './kittyNotificationId.js'
import { recordNotificationMethodUsed } from './notificationAnalytics.js'

describe('notification infrastructure adapters', () => {
  test('preserves Kitty identifier generation', () => {
    expect(generateKittyNotificationId(() => 0)).toBe(0)
    expect(generateKittyNotificationId(() => 0.12349)).toBe(1234)
    expect(generateKittyNotificationId(() => 0.99999)).toBe(9999)
  })

  test('maps delivery metadata to the established analytics event', () => {
    const events: Array<{ eventName: string; metadata: unknown }> = []

    recordNotificationMethodUsed(
      {
        configuredChannel: 'auto',
        methodUsed: 'no_method_available',
        terminal: null,
      },
      (eventName, metadata) => events.push({ eventName, metadata }),
    )

    expect(events).toEqual([
      {
        eventName: 'tengu_notification_method_used',
        metadata: {
          configured_channel: 'auto',
          method_used: 'no_method_available',
          term: null,
        },
      },
    ])
  })
})
