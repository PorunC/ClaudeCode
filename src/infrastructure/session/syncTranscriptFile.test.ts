import { afterEach, describe, expect, test } from 'bun:test'
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { FsOperations } from '../filesystem/fsProvider.js'
import {
  appendTranscriptEntrySync,
  readTranscriptTailSync,
  type SyncTranscriptFileDependencies,
} from './syncTranscriptFile.js'

type SyncFileSystem = Pick<FsOperations, 'appendFileSync' | 'mkdirSync'>

const temporaryDirectories: string[] = []

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

describe('synchronous transcript file infrastructure', () => {
  test('serializes and appends one permission-restricted JSONL entry', () => {
    const calls: unknown[] = []
    const fileSystem: SyncFileSystem = {
      appendFileSync: (path, data, options) => {
        calls.push(['append', path, data, options])
      },
      mkdirSync: (path, options) => {
        calls.push(['mkdir', path, options])
      },
    }
    const dependencies: SyncTranscriptFileDependencies = {
      getFileSystem: () => {
        calls.push(['get-fs'])
        return fileSystem
      },
      stringify: value => {
        calls.push(['stringify', value])
        return '{"type":"tag"}'
      },
    }
    const entry = { type: 'tag', tag: 'review' }

    appendTranscriptEntrySync(dependencies, '/sessions/id.jsonl', entry)

    expect(calls).toEqual([
      ['get-fs'],
      ['stringify', entry],
      [
        'append',
        '/sessions/id.jsonl',
        '{"type":"tag"}\n',
        { mode: 0o600 },
      ],
    ])
  })

  test('creates the parent and retries after any initial append failure', () => {
    const calls: unknown[] = []
    let appendCount = 0
    const fileSystem: SyncFileSystem = {
      appendFileSync: (path, data, options) => {
        appendCount++
        calls.push(['append', path, data, options])
        if (appendCount === 1) throw new Error('missing parent')
      },
      mkdirSync: (path, options) => {
        calls.push(['mkdir', path, options])
      },
    }

    appendTranscriptEntrySync(
      {
        getFileSystem: () => fileSystem,
        stringify: () => '{}',
      },
      '/sessions/nested/id.jsonl',
      {},
    )

    expect(calls).toEqual([
      ['append', '/sessions/nested/id.jsonl', '{}\n', { mode: 0o600 }],
      ['mkdir', '/sessions/nested', { mode: 0o700 }],
      ['append', '/sessions/nested/id.jsonl', '{}\n', { mode: 0o600 }],
    ])
  })

  test('reads only the requested tail bytes and tolerates missing files', () => {
    const directory = mkdtempSync(join(tmpdir(), 'transcript-tail-'))
    temporaryDirectories.push(directory)
    const path = join(directory, 'session.jsonl')
    writeFileSync(path, '0123456789')

    expect(readTranscriptTailSync(path, 4)).toBe('6789')
    expect(readTranscriptTailSync(path, 64)).toBe('0123456789')
    expect(readTranscriptTailSync(join(directory, 'missing.jsonl'), 64)).toBe(
      '',
    )
  })
})
