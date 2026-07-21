import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'

describe('memory folder option composition', () => {
  test('owns the exact TEAMMEM conditional load and live gate', () => {
    const source = readFileSync(
      new URL('./memoryFolderOptions.ts', import.meta.url),
      'utf8',
    )

    expect(source).toContain("feature('TEAMMEM')")
    expect(source).toContain("require('../memdir/teamMemPaths.js')")
    expect(source).toContain("if (!feature('TEAMMEM')) return false")
    expect(source).toContain('teamMemPaths!.isTeamMemoryEnabled()')
    expect(source).toContain('teamMemPaths!.getTeamMemPath()')
  })

  test('binds auto-memory and agent path dependencies', () => {
    const source = readFileSync(
      new URL('./memoryFolderOptions.ts', import.meta.url),
      'utf8',
    )

    expect(source).toContain('createMemoryFolderOptionsUseCase')
    expect(source).toContain('isAutoMemoryEnabled')
    expect(source).toContain('getAutoMemPath')
    expect(source).toContain('getAgentMemoryDir')
  })
})
