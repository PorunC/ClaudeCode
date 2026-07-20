import { describe, expect, test } from 'bun:test'
import { projectEnvironmentHookResults } from './environmentHookResults.js'

describe('environment Hook result projection', () => {
  test('preserves watch path order and duplicates', () => {
    expect(
      projectEnvironmentHookResults([
        { watchPaths: ['/one', '/shared'] },
        {},
        { watchPaths: ['/shared', '/two'] },
      ]).watchPaths,
    ).toEqual(['/one', '/shared', '/shared', '/two'])
  })

  test('drops only falsy system messages without trimming', () => {
    expect(
      projectEnvironmentHookResults([
        { systemMessage: undefined },
        { systemMessage: '' },
        { systemMessage: ' first ' },
        { systemMessage: ' ' },
        { systemMessage: 'second' },
      ]).systemMessages,
    ).toEqual([' first ', ' ', 'second'])
  })
})
