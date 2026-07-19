import { expect, test } from 'bun:test'
import { useAwaySummary } from './awaySummaryHook.js'

test('away summary hook facade preserves the Bootstrap owner', async () => {
  const legacy = await import('../hooks/useAwaySummary.js')
  expect(legacy.useAwaySummary).toBe(useAwaySummary)
})
