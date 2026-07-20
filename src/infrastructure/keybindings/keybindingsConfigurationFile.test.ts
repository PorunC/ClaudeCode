import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { createKeybindingsConfigurationFile } from './keybindingsConfigurationFile.js'

const temporaryDirectories: string[] = []

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map(path =>
      rm(path, { recursive: true, force: true }),
    ),
  )
})

describe('createKeybindingsConfigurationFile', () => {
  test('creates parent directories and never overwrites an existing file', async () => {
    const root = await mkdtemp(join(tmpdir(), 'keybindings-config-'))
    temporaryDirectories.push(root)
    const configurationPath = join(root, 'nested', 'keybindings.json')
    let generations = 0

    const create = (contents: string) =>
      createKeybindingsConfigurationFile(configurationPath, () => {
        generations += 1
        return contents
      })

    expect(await create('first')).toBe('created')
    expect(await create('second')).toBe('already-exists')
    expect(await readFile(configurationPath, 'utf-8')).toBe('first')
    expect(generations).toBe(2)
  })
})
