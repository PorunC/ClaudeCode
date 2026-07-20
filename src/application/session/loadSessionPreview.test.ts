import { describe, expect, test } from 'bun:test'
import type { LogOption } from '../../types/logs.js'
import {
  loadSessionPreview,
  type LoadSessionPreviewDependencies,
} from './loadSessionPreview.js'

function createLog(overrides: Partial<LogOption>): LogOption {
  return {
    messages: [],
    firstPrompt: '',
    ...overrides,
  } as LogOption
}

describe('session preview loading application policy', () => {
  test('does not load an already complete log', () => {
    const log = createLog({
      messages: [{ sessionId: 'session-1' } as never],
    })
    const dependencies: LoadSessionPreviewDependencies = {
      loadFullLog: async () => {
        throw new Error('full logs must not reload')
      },
    }

    expect(loadSessionPreview(dependencies, log)).toBeNull()
  })

  test('returns the storage request for a lite log', async () => {
    const events: unknown[] = []
    const log = createLog({ sessionId: 'session-1' })
    const hydrated = createLog({
      sessionId: 'session-1',
      messages: [{ sessionId: 'session-1' } as never],
    })
    const dependencies: LoadSessionPreviewDependencies = {
      loadFullLog: async received => {
        events.push(['load', received])
        return hydrated
      },
    }

    await expect(loadSessionPreview(dependencies, log)).resolves.toBe(
      hydrated,
    )
    expect(events).toEqual([['load', log]])
  })
})
