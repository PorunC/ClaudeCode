import { describe, expect, test } from 'bun:test'
import { IDLE_SPECULATION_STATE } from './state.js'

describe('prompt suggestion application state', () => {
  test('exposes the established idle speculation state', () => {
    expect(IDLE_SPECULATION_STATE).toEqual({ status: 'idle' })
  })

  test('keeps the legacy compatibility exports identical', async () => {
    const [storeFacade, reactFacade] = await Promise.all([
      import('../../state/AppStateStore.js'),
      import('../../state/AppState.js'),
    ])

    expect(storeFacade.IDLE_SPECULATION_STATE).toBe(IDLE_SPECULATION_STATE)
    expect(reactFacade.IDLE_SPECULATION_STATE).toBe(IDLE_SPECULATION_STATE)
  })
})
