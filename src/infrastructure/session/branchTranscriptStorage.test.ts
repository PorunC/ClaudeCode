import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, stat, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import type { UUID } from 'crypto'
import type { Entry } from '../../types/logs.js'
import {
  createBranchSessionId,
  ensureBranchProjectDirectory,
  loadBranchTranscript,
  saveBranchTranscript,
} from './branchTranscriptStorage.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

async function createTemporaryDirectory(): Promise<string> {
  const path = await mkdtemp(join(tmpdir(), 'branch-transcript-'))
  temporaryDirectories.push(path)
  return path
}

describe('branch transcript storage', () => {
  test('distinguishes unreadable, empty, and parsed transcripts', async () => {
    const root = await createTemporaryDirectory()
    const path = join(root, 'current.jsonl')

    expect(await loadBranchTranscript(path)).toEqual({
      kind: 'unreadable',
    })
    await writeFile(path, '')
    expect(await loadBranchTranscript(path)).toEqual({ kind: 'empty' })

    await writeFile(
      path,
      '{"type":"custom-title","sessionId":"session","customTitle":"Review"}\n',
    )
    expect(await loadBranchTranscript(path)).toEqual({
      kind: 'loaded',
      entries: [
        {
          type: 'custom-title',
          sessionId: 'session',
          customTitle: 'Review',
        },
      ],
    })
  })

  test('creates a private directory and writes newline-terminated JSONL', async () => {
    const root = await createTemporaryDirectory()
    const projectDirectory = join(root, 'nested', 'project')
    const path = join(projectDirectory, 'fork.jsonl')
    const entry = {
      type: 'custom-title',
      sessionId: '00000000-0000-4000-8000-000000000021' as UUID,
      customTitle: 'Review',
    } satisfies Entry

    await ensureBranchProjectDirectory(projectDirectory)
    await saveBranchTranscript(path, [entry])

    expect(await readFile(path, 'utf8')).toBe(
      '{"type":"custom-title","sessionId":"00000000-0000-4000-8000-000000000021","customTitle":"Review"}\n',
    )
    expect((await stat(projectDirectory)).isDirectory()).toBe(true)
    expect((await stat(path)).isFile()).toBe(true)
  })

  test('generates UUID session identifiers', () => {
    expect(createBranchSessionId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })
})
