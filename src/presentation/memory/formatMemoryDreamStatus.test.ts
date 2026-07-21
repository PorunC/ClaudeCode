import { describe, expect, test } from 'bun:test'
import { formatMemoryDreamStatus } from './formatMemoryDreamStatus.js'

describe('memory dream status presentation', () => {
  test('preserves running, loading, and never-run copy', () => {
    expect(formatMemoryDreamStatus({ kind: 'running' })).toBe('running')
    expect(formatMemoryDreamStatus({ kind: 'loading' })).toBe('')
    expect(formatMemoryDreamStatus({ kind: 'never' })).toBe('never')
  })

  test('formats the last completed run timestamp', () => {
    let formattedDate: Date | undefined

    expect(
      formatMemoryDreamStatus(
        { kind: 'last-ran', timestamp: 123 },
        date => {
          formattedDate = date
          return 'relative time'
        },
      ),
    ).toBe('last ran relative time')
    expect(formattedDate?.getTime()).toBe(123)
  })
})
