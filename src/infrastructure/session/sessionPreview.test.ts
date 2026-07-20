import { expect, test } from 'bun:test'
import type { LogOption } from '../../types/logs.js'
import {
  loadSessionPreviewLog,
  type SessionPreviewStorageDependencies,
} from './sessionPreview.js'

test('session preview infrastructure delegates the complete log read', async () => {
  const events: unknown[] = []
  const log = { sessionId: 'session-1', messages: [] } as LogOption
  const hydrated = {
    sessionId: 'session-1',
    messages: [{ sessionId: 'session-1' }],
  } as LogOption
  const dependencies: SessionPreviewStorageDependencies = {
    loadFullLog: async received => {
      events.push(['load', received])
      return hydrated
    },
  }

  await expect(loadSessionPreviewLog(log, dependencies)).resolves.toBe(
    hydrated,
  )
  expect(events).toEqual([['load', log]])
})
