import { expect, test } from 'bun:test'
import { useClaudeAiLimits } from '../presentation/rateLimits/useClaudeAiLimits.js'

test('Claude AI limits hook facade preserves the presentation hook', async () => {
  const legacy = await import('./claudeAiLimitsHook.js')

  expect(legacy.useClaudeAiLimits).toBe(useClaudeAiLimits)
})
