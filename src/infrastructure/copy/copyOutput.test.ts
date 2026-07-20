import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  copyTextToTerminalClipboard,
  writeCopyFallbackFile,
} from './copyOutput.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

describe('copy output infrastructure', () => {
  test('writes clipboard protocol output only when present', async () => {
    const events: unknown[] = []
    await copyTextToTerminalClipboard('text', {
      setClipboard: async text => {
        events.push(['clipboard', text])
        return '<osc52>'
      },
      writeStdout: output => events.push(['stdout', output]),
    })
    expect(events).toEqual([
      ['clipboard', 'text'],
      ['stdout', '<osc52>'],
    ])

    events.length = 0
    await copyTextToTerminalClipboard('text', {
      setClipboard: async () => undefined,
      writeStdout: output => events.push(['stdout', output]),
    })
    expect(events).toEqual([])
  })

  test('creates the fallback directory and returns the written path', async () => {
    const root = await mkdtemp(join(tmpdir(), 'copy-output-'))
    temporaryDirectories.push(root)
    const directory = join(root, 'nested')

    const path = await writeCopyFallbackFile(
      'copied text',
      'response.md',
      directory,
    )
    expect(path).toBe(join(directory, 'response.md'))
    expect(await readFile(path, 'utf8')).toBe('copied text')
  })
})
