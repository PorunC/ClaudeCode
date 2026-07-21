import { describe, expect, test } from 'bun:test'
import { extractHookTimingInfo } from './hookTiming.js'

describe('hook timing metadata projection', () => {
  test('projects command and duration from an attachment', () => {
    expect(
      extractHookTimingInfo({
        type: 'attachment',
        attachment: { command: 'lint', durationMs: 125 },
      }),
    ).toEqual({ command: 'lint', durationMs: 125 })
  })

  test('accepts zero values because only undefined is absent', () => {
    expect(
      extractHookTimingInfo({
        type: 'attachment',
        attachment: { command: '', durationMs: 0 },
      }),
    ).toEqual({ command: '', durationMs: 0 })
  })

  test('ignores non-attachments and incomplete metadata', () => {
    expect(extractHookTimingInfo({ type: 'progress' })).toBeUndefined()
    expect(
      extractHookTimingInfo({
        type: 'attachment',
        attachment: { command: 'lint' },
      }),
    ).toBeUndefined()
    expect(
      extractHookTimingInfo({
        type: 'attachment',
        attachment: { durationMs: 125 },
      }),
    ).toBeUndefined()
    expect(extractHookTimingInfo(null)).toBeUndefined()
  })
})
