import { describe, expect, test } from 'bun:test'
import {
  createSessionMetadataStore,
  getActiveSessionTitle,
  sessionMetadataStore,
} from './sessionMetadataStore.js'

describe('active session metadata application state', () => {
  test('updates through immutable snapshots', () => {
    const store = createSessionMetadataStore({
      customTitle: 'initial title',
      tag: 'initial-tag',
    })
    const initial = store.getSnapshot()

    store.update({ customTitle: 'updated title' })

    expect(store.getSnapshot()).toEqual({
      customTitle: 'updated title',
      tag: 'initial-tag',
    })
    expect(store.getSnapshot()).not.toBe(initial)
    expect(initial.customTitle).toBe('initial title')
  })

  test('restores metadata with startup title precedence', () => {
    const store = createSessionMetadataStore({
      customTitle: 'startup title',
      tag: 'old-tag',
    })

    store.restore({
      customTitle: 'resumed title',
      tag: 'resumed-tag',
      agentName: 'reviewer',
    })

    expect(store.getSnapshot()).toEqual({
      customTitle: 'startup title',
      tag: 'resumed-tag',
      agentName: 'reviewer',
    })
  })

  test('clears every active-session field', () => {
    const store = createSessionMetadataStore({
      customTitle: 'title',
      mode: 'coordinator',
      worktreeSession: null,
    })

    store.clear()

    expect(store.getSnapshot()).toEqual({})
  })

  test('exposes the active title through a narrow query', () => {
    try {
      sessionMetadataStore.update({ customTitle: 'visible title' })

      expect(getActiveSessionTitle()).toBe('visible title')
    } finally {
      sessionMetadataStore.clear()
    }
  })
})
