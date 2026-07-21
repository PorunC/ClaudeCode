import { describe, expect, test } from 'bun:test'
import {
  createThinkbackPlayCommandCall,
  formatThinkbackPlayResult,
} from './thinkbackPlay.js'

describe('thinkback-play presentation', () => {
  test('preserves every historical result message', () => {
    expect(formatThinkbackPlayResult({ kind: 'not-installed' })).toBe(
      'Thinkback plugin not installed. Run /think-back first to install it.',
    )
    expect(formatThinkbackPlayResult({ kind: 'path-missing' })).toBe(
      'Thinkback plugin installation path not found.',
    )
    expect(
      formatThinkbackPlayResult({ kind: 'played', message: 'complete' }),
    ).toBe('complete')
  })

  test('adapts the use case result to a local text command', async () => {
    const events: string[] = []
    const call = createThinkbackPlayCommandCall(async () => {
      events.push('play')
      return { kind: 'played', message: 'animation complete' }
    })

    await expect(call('ignored', {} as never)).resolves.toEqual({
      type: 'text',
      value: 'animation complete',
    })
    expect(events).toEqual(['play'])
  })
})
