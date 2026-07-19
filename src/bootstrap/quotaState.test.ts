import { expect, test } from 'bun:test'
import * as state from '../application/rateLimits/state.js'
import * as quotaState from './quotaState.js'

test('quota state facade preserves Bootstrap and Application owners', async () => {
  const legacy = await import('../services/claudeAiLimits.js')

  expect(legacy.emitStatusChange).toBe(quotaState.emitStatusChange)
  expect(legacy.extractQuotaStatusFromHeaders).toBe(
    quotaState.extractQuotaStatusFromHeaders,
  )
  expect(legacy.extractQuotaStatusFromError).toBe(
    quotaState.extractQuotaStatusFromError,
  )
  expect(legacy.getRawUtilization).toBe(state.getRawUtilization)
})
