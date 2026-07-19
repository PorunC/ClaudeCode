import { expect, test } from 'bun:test'
import { withMemoryCorrectionHint } from './memoryCorrectionHint.js'

test('memory correction infrastructure preserves the legacy facade identity', async () => {
  const legacy = await import('../../utils/messages.js')

  expect(legacy.withMemoryCorrectionHint).toBe(withMemoryCorrectionHint)
})
