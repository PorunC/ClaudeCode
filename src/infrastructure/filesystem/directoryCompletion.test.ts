import { afterEach, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  clearPathCache,
  getDirectoryCompletions,
  parsePartialPath,
} from './directoryCompletion.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  clearPathCache()
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

describe('directory completion filesystem adapter', () => {
  test('parses a partial path relative to the supplied base directory', () => {
    expect(parsePartialPath('src/com', '/workspace')).toEqual({
      directory: join('/workspace', 'src'),
      prefix: 'com',
    })
  })

  test('returns visible directory matches and excludes files and hidden entries', async () => {
    const root = await mkdtemp(join(tmpdir(), 'claude-add-dir-'))
    temporaryDirectories.push(root)
    await mkdir(join(root, 'source'))
    await mkdir(join(root, 'scripts'))
    await mkdir(join(root, '.secret'))
    await Bun.write(join(root, 'settings.json'), '{}')

    const completions = await getDirectoryCompletions(join(root, 's'))
    expect(completions.sort((left, right) => left.id.localeCompare(right.id))).toEqual([
      {
        id: join(root, 'scripts'),
        displayText: 'scripts/',
        description: 'directory',
        metadata: { type: 'directory' },
      },
      {
        id: join(root, 'source'),
        displayText: 'source/',
        description: 'directory',
        metadata: { type: 'directory' },
      },
    ])
  })
})
