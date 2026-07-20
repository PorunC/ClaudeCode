import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isFilesCommandEnabled } from './filesFeature.js'

describe('files command composition', () => {
  test('preserves the internal USER_TYPE availability rule', () => {
    expect(isFilesCommandEnabled({})).toBe(false)
    expect(isFilesCommandEnabled({ USER_TYPE: 'external' })).toBe(false)
    expect(isFilesCommandEnabled({ USER_TYPE: 'Ant' })).toBe(false)
    expect(isFilesCommandEnabled({ USER_TYPE: 'ant' })).toBe(true)
  })

  test('keeps cache, cwd, and path adapters in Bootstrap', () => {
    const bootstrap = readFileSync(
      new URL('./filesCommand.ts', import.meta.url),
      'utf8',
    )
    const command = readFileSync(
      new URL('../commands/files/files.ts', import.meta.url),
      'utf8',
    )
    const commandIndex = readFileSync(
      new URL('../commands/files/index.ts', import.meta.url),
      'utf8',
    )
    const presentation = readFileSync(
      new URL('../presentation/commands/files.ts', import.meta.url),
      'utf8',
    )

    expect(bootstrap).toContain('cacheKeys')
    expect(bootstrap).toContain('relative(getCwd(), file)')
    expect(command).toContain('/bootstrap/filesCommand.js')
    expect(command).toContain('/presentation/commands/files.js')
    expect(command).not.toContain('cacheKeys')
    expect(command).not.toContain('getCwd')
    expect(command).not.toContain("from 'path'")
    expect(commandIndex).toContain('/bootstrap/filesFeature.js')
    expect(commandIndex).not.toContain('process.env')
    expect(presentation).not.toContain('cacheKeys')
    expect(presentation).not.toContain('getCwd')
    expect(presentation).not.toContain("from 'path'")
  })
})
