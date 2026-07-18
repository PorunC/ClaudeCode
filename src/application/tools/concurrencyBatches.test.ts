import { describe, expect, test } from 'bun:test'
import { partitionConcurrentBatches } from './concurrencyBatches.js'

describe('tool concurrency batching', () => {
  test('groups only consecutive safe items', () => {
    const batches = partitionConcurrentBatches(
      ['read-1', 'read-2', 'write', 'read-3'],
      item => item.startsWith('read'),
    )

    expect(batches).toEqual([
      { isConcurrencySafe: true, items: ['read-1', 'read-2'] },
      { isConcurrencySafe: false, items: ['write'] },
      { isConcurrencySafe: true, items: ['read-3'] },
    ])
  })

  test('returns no batches for an empty input', () => {
    expect(partitionConcurrentBatches([], () => true)).toEqual([])
  })
})
