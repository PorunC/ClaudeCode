import { describe, expect, test } from 'bun:test'
import {
  createReadStateSeed,
  shouldSeedReadState,
} from './readStateSeed.js'

describe('read-state seed domain policy', () => {
  test('accepts an unchanged or older disk timestamp and rejects a newer file', () => {
    expect(shouldSeedReadState(1000.9, 1000)).toBe(true)
    expect(shouldSeedReadState(9999.9, 10000)).toBe(true)
    expect(shouldSeedReadState(1001, 1000)).toBe(false)
  })

  test('strips only a leading BOM and normalizes CRLF content', () => {
    expect(createReadStateSeed('\ufefffirst\r\nsecond\rthird', 1234.9)).toEqual({
      content: 'first\nsecond\rthird',
      timestamp: 1234,
      offset: undefined,
      limit: undefined,
    })
  })

  test('keeps empty content and exact cache field semantics', () => {
    expect(createReadStateSeed('', 10)).toEqual({
      content: '',
      timestamp: 10,
      offset: undefined,
      limit: undefined,
    })
  })

  test('keeps CLI, filesystem, runtime, and business orchestration out of Domain', async () => {
    const source = await Bun.file(
      new URL('./readStateSeed.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('application/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('fs/promises')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
