import { afterEach, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { getSessionFilesWithMtime as compatibilityReader } from '../../utils/sessionStorage.js'
import { getSessionFilesWithMtime } from './sessionFileMetadata.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

async function createTemporaryDirectory(): Promise<string> {
  const path = await mkdtemp(join(tmpdir(), 'session-metadata-'))
  temporaryDirectories.push(path)
  return path
}

describe('session file metadata', () => {
  test('keeps the legacy export bound to the infrastructure reader', () => {
    expect(compatibilityReader).toBe(getSessionFilesWithMtime)
  })

  test('returns metadata only for UUID-named JSONL files', async () => {
    const directory = await createTemporaryDirectory()
    const sessionId = '12345678-1234-1234-1234-123456789abc'
    const sessionPath = join(directory, `${sessionId}.jsonl`)
    await Promise.all([
      writeFile(sessionPath, 'session-data'),
      writeFile(join(directory, 'not-a-uuid.jsonl'), 'ignored'),
      writeFile(join(directory, `${sessionId}.txt`), 'ignored'),
      mkdir(join(directory, '87654321-4321-4321-4321-cba987654321.jsonl')),
    ])

    const result = await getSessionFilesWithMtime(directory)
    expect([...result.keys()]).toEqual([sessionId])
    expect(result.get(sessionId)).toMatchObject({
      path: sessionPath,
      size: 'session-data'.length,
    })
    expect(result.get(sessionId)?.mtime).toBeNumber()
    expect(result.get(sessionId)?.ctime).toBeNumber()
  })

  test('returns an empty map for a missing project directory', async () => {
    expect(
      await getSessionFilesWithMtime('/missing/insights-project'),
    ).toEqual(new Map())
  })
})
