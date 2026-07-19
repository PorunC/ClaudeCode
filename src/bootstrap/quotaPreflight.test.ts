import { expect, test } from 'bun:test'
import { checkQuotaStatus } from './quotaPreflight.js'

test('quota preflight facade preserves the Bootstrap owner', async () => {
  const legacy = await import('../services/claudeAiLimits.js')
  expect(legacy.checkQuotaStatus).toBe(checkQuotaStatus)
})
