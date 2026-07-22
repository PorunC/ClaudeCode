import { describe, expect, test } from 'bun:test'
import { projectRewindFilesControlOutcome } from './rewindControlOutcome.js'

describe('rewind files SDK control outcome', () => {
  test('projects a successful rewind without changing its response object', () => {
    const result = { canRewind: true }

    expect(projectRewindFilesControlOutcome(result, false)).toEqual({
      type: 'success',
      response: result,
    })
  })

  test('preserves dry-run success semantics even when the result reports an error', () => {
    const result = {
      canRewind: false,
      error: 'File rewinding is not enabled.',
    }

    expect(projectRewindFilesControlOutcome(result, true)).toEqual({
      type: 'success',
      response: result,
    })
  })

  test('projects non-dry-run failures with the established fallback', () => {
    expect(
      projectRewindFilesControlOutcome(
        { canRewind: false, error: 'No file checkpoint found.' },
        false,
      ),
    ).toEqual({ type: 'error', message: 'No file checkpoint found.' })
    expect(
      projectRewindFilesControlOutcome({ canRewind: false }, false),
    ).toEqual({ type: 'error', message: 'Unexpected error' })
  })

  test('depends only on the Application result contract', async () => {
    const source = await Bun.file(
      new URL('./rewindControlOutcome.ts', import.meta.url),
    ).text()

    expect(source).toContain('../../application/files/rewindFiles.js')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
  })
})
