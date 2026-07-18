import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { fileReadCache as legacyFileReadCache } from '../../utils/fileReadCache.js'
import { detectFileEncoding } from './detectFileEncoding.js'
import { fileReadCache } from './fileReadCache.js'

describe('cached file reading infrastructure', () => {
  const temporaryDirectories: string[] = []

  afterEach(async () => {
    fileReadCache.clear()
    await Promise.all(
      temporaryDirectories.splice(0).map(path =>
        rm(path, { recursive: true, force: true }),
      ),
    )
  })

  test('preserves the legacy cache facade and normalized reads', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'claude-file-cache-'))
    temporaryDirectories.push(directory)
    const path = join(directory, 'content.txt')
    await writeFile(path, 'first\r\nsecond', 'utf8')

    expect(legacyFileReadCache).toBe(fileReadCache)
    expect(fileReadCache.readFile(path)).toEqual({
      content: 'first\nsecond',
      encoding: 'utf8',
    })
    expect(fileReadCache.getStats()).toEqual({ size: 1, entries: [path] })
  })

  test('detects BOM encoding and keeps the missing-file fallback', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'claude-file-encoding-'))
    temporaryDirectories.push(directory)
    const path = join(directory, 'utf16.txt')
    await writeFile(path, Buffer.from([0xff, 0xfe, 0x41, 0x00]))

    expect(detectFileEncoding(path)).toBe('utf16le')
    expect(detectFileEncoding(join(directory, 'missing.txt'))).toBe('utf8')
  })
})
