import { describe, expect, test } from 'bun:test'
import { createShowInIdePromptQueries } from './showInIdePrompt.js'

function createQueries(
  cwd: string,
  supportedVSCodeTerminal: boolean,
  events: string[] = [],
) {
  return createShowInIdePromptQueries({
    getCwd: () => {
      events.push('cwd')
      return cwd
    },
    isSupportedVSCodeTerminal: () => {
      events.push('terminal')
      return supportedVSCodeTerminal
    },
  })
}

describe('show-in-IDE prompt application queries', () => {
  test('derives the filename without reading runtime state', () => {
    const events: string[] = []
    const queries = createQueries('/repo', false, events)

    expect(queries.getFileName('/repo/src/file.ts')).toBe('file.ts')
    expect(events).toEqual([])
  })

  test('classifies symlink targets relative to the current cwd', () => {
    const events: string[] = []
    const queries = createQueries('/repo', false, events)

    expect(queries.getSymlinkContext('/repo/src/file.ts')).toEqual({
      target: '/repo/src/file.ts',
      isOutsideWorkingDirectory: false,
    })
    expect(queries.getSymlinkContext('/other/file.ts')).toEqual({
      target: '/other/file.ts',
      isOutsideWorkingDirectory: true,
    })
    expect(events).toEqual(['cwd', 'cwd'])
  })

  test('delegates the established VS Code terminal hint', () => {
    const events: string[] = []
    const queries = createQueries('/repo', true, events)

    expect(queries.shouldShowSaveFileHint()).toBeTrue()
    expect(events).toEqual(['terminal'])
  })
})
