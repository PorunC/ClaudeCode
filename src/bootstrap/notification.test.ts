import { describe, expect, test } from 'bun:test'
import { sendNotification } from './notification.js'

describe('notification composition', () => {
  test('preserves the historical notifier facade identity', async () => {
    const legacy = await import('../services/notifier.js')
    expect(legacy.sendNotification).toBe(sendNotification)
  })
})
