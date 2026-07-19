import { expect, test } from 'bun:test'
import * as context from '../domain/conversation/memorySelectionContext.js'
import * as legacy from '../utils/attachments.js'

test('memory selection exports preserve their Domain identities', () => {
  expect(legacy.collectSurfacedMemories).toBe(
    context.collectSurfacedMemories,
  )
  expect(legacy.collectRecentSuccessfulTools).toBe(
    context.collectRecentSuccessfulTools,
  )
})
