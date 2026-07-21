import { describe, expect, test } from 'bun:test'
import {
  advanceMemoryToggleFocus,
  getLastMemoryToggleIndex,
  getMemoryToggleAction,
  retreatMemoryToggleFocus,
} from './memorySelectorFocus.js'

describe('memory selector focus presentation model', () => {
  test('uses only the visible toggle rows as navigation bounds', () => {
    expect(getLastMemoryToggleIndex(false)).toBe(0)
    expect(getLastMemoryToggleIndex(true)).toBe(1)
  })

  test('advances through toggles and exits after the last row', () => {
    expect(advanceMemoryToggleFocus(null, 1)).toBeNull()
    expect(advanceMemoryToggleFocus(0, 0)).toBeNull()
    expect(advanceMemoryToggleFocus(0, 1)).toBe(1)
    expect(advanceMemoryToggleFocus(1, 1)).toBeNull()
  })

  test('retreats toward the first toggle without exiting', () => {
    expect(retreatMemoryToggleFocus(null)).toBeNull()
    expect(retreatMemoryToggleFocus(0)).toBe(0)
    expect(retreatMemoryToggleFocus(1)).toBe(0)
  })

  test('maps only established toggle indexes to actions', () => {
    expect(getMemoryToggleAction(null)).toBeNull()
    expect(getMemoryToggleAction(0)).toBe('auto-memory')
    expect(getMemoryToggleAction(1)).toBe('auto-dream')
    expect(getMemoryToggleAction(2)).toBeNull()
  })
})
