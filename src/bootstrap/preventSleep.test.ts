import { describe, expect, test } from 'bun:test'
import {
  forceStopPreventSleep,
  startPreventSleep,
  stopPreventSleep,
} from './preventSleep.js'

describe('prevent-sleep composition', () => {
  test('preserves all historical service facade function identities', async () => {
    const legacy = await import('../services/preventSleep.js')
    expect(legacy.startPreventSleep).toBe(startPreventSleep)
    expect(legacy.stopPreventSleep).toBe(stopPreventSleep)
    expect(legacy.forceStopPreventSleep).toBe(forceStopPreventSleep)
  })
})
