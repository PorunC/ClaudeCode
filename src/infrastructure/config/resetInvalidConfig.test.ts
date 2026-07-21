import { afterEach, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { resetInvalidConfigFile } from './resetInvalidConfig.js'

const temporaryDirectories: string[] = []

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('restores the established indented config representation', () => {
  const directory = mkdtempSync(join(tmpdir(), 'invalid-config-'))
  temporaryDirectories.push(directory)
  const filePath = join(directory, 'config.json')

  resetInvalidConfigFile(filePath, {
    enabled: true,
    nested: { value: 2 },
  })

  expect(readFileSync(filePath, 'utf8')).toBe(
    '{\n  "enabled": true,\n  "nested": {\n    "value": 2\n  }\n}',
  )
})
