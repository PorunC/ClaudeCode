import { describe, expect, test } from 'bun:test'
import {
  getDynamicSkillAttachments,
  type DynamicSkillAttachmentDependencies,
  type DynamicSkillDirectoryEntry,
} from './dynamicSkillAttachments.js'

function entry(
  name: string,
  type: 'directory' | 'symlink' | 'file',
): DynamicSkillDirectoryEntry {
  return {
    name,
    isDirectory: () => type === 'directory',
    isSymbolicLink: () => type === 'symlink',
  }
}

function dependencies(
  overrides: Partial<DynamicSkillAttachmentDependencies> = {},
): DynamicSkillAttachmentDependencies {
  return {
    readDirectory: async () => [],
    assertSkillFile: async () => {},
    getDisplayPath: directory => directory.replace('/workspace/', ''),
    ...overrides,
  }
}

describe('dynamic skill attachment application flow', () => {
  test('discovers directory and symlink skills in trigger order', async () => {
    const triggers = new Set(['/workspace/first', '/workspace/second'])
    const result = await getDynamicSkillAttachments(
      triggers,
      dependencies({
        readDirectory: async directory =>
          directory.endsWith('first')
            ? [
                entry('alpha', 'directory'),
                entry('readme.md', 'file'),
                entry('linked', 'symlink'),
              ]
            : [entry('beta', 'directory')],
      }),
    )

    expect(result).toEqual([
      {
        type: 'dynamic_skill',
        skillDir: '/workspace/first',
        skillNames: ['alpha', 'linked'],
        displayPath: 'first',
      },
      {
        type: 'dynamic_skill',
        skillDir: '/workspace/second',
        skillNames: ['beta'],
        displayPath: 'second',
      },
    ])
    expect(triggers.size).toBe(0)
  })

  test('skips missing skill files and unreadable directories before clearing triggers', async () => {
    const triggers = new Set(['/workspace/missing', '/workspace/skills'])
    const result = await getDynamicSkillAttachments(
      triggers,
      dependencies({
        readDirectory: async directory => {
          if (directory.endsWith('missing')) throw new Error('missing')
          return [entry('valid', 'directory'), entry('invalid', 'directory')]
        },
        assertSkillFile: async (_directory, skillName) => {
          if (skillName === 'invalid') throw new Error('no SKILL.md')
        },
      }),
    )

    expect(result).toEqual([
      {
        type: 'dynamic_skill',
        skillDir: '/workspace/skills',
        skillNames: ['valid'],
        displayPath: 'skills',
      },
    ])
    expect(triggers.size).toBe(0)
  })

  test('returns immediately for absent or empty triggers', async () => {
    let reads = 0
    const deps = dependencies({
      readDirectory: async () => {
        reads++
        return []
      },
    })

    expect(await getDynamicSkillAttachments(undefined, deps)).toEqual([])
    expect(await getDynamicSkillAttachments(new Set(), deps)).toEqual([])
    expect(reads).toBe(0)
  })
})
