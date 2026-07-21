import { describe, expect, test } from 'bun:test'
import { resolveInitialMemoryPath } from './memorySelectionHistory.js'

describe('memory selection history domain rule', () => {
  const options = [{ value: '/user' }, { value: '/project' }]

  test('uses a remembered path that is still available', () => {
    expect(resolveInitialMemoryPath(options, '/project')).toBe('/project')
  })

  test('falls back to the first option when history is absent or stale', () => {
    expect(resolveInitialMemoryPath(options, undefined)).toBe('/user')
    expect(resolveInitialMemoryPath(options, '/removed')).toBe('/user')
  })

  test('uses an empty path when there are no options', () => {
    expect(resolveInitialMemoryPath([], '/removed')).toBe('')
  })
})
