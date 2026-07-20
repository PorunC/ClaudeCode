import { describe, expect, test } from 'bun:test'
import { formatContextFiles, runFilesCommand } from './files.js'

describe('files command presentation', () => {
  test('preserves empty and ordered file output', () => {
    expect(formatContextFiles([])).toEqual({
      type: 'text',
      value: 'No files in context',
    })
    expect(formatContextFiles(['src/a.ts', '../shared/b.ts'])).toEqual({
      type: 'text',
      value: 'Files in context:\nsrc/a.ts\n../shared/b.ts',
    })
  })

  test('passes the injected cache to the application use case', async () => {
    const cache = { id: 'cache' }
    const events: unknown[] = []
    expect(
      await runFilesCommand(value => {
        events.push(value)
        return ['src/a.ts']
      }, cache),
    ).toEqual({ type: 'text', value: 'Files in context:\nsrc/a.ts' })
    expect(events).toEqual([cache])
  })
})
