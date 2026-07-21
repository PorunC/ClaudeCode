import { describe, expect, test } from 'bun:test'
import type { MemoryFileSelectionQuery } from './memoryFileSelection.js'
import { createMemoryFileOptionsUseCase } from './buildMemoryFileOptions.js'

describe('memory file options application use case', () => {
  test('enriches only final candidates in the established call order', () => {
    const events: unknown[] = []
    const files = Promise.resolve([])
    const memoryFiles: MemoryFileSelectionQuery = {
      getFiles: () => files,
      getUserMemoryPath: () => {
        events.push(['user-path'])
        return '/home/user/.claude/CLAUDE.md'
      },
      getProjectMemoryPath: () => {
        events.push(['project-path'])
        return '/workspace/CLAUDE.md'
      },
      getDisplayPath: path => {
        events.push(['display-path', path])
        return path === '/workspace/CLAUDE.md'
          ? 'CLAUDE.md'
          : '~/.claude/CLAUDE.md'
      },
      isProjectInGitRepo: () => {
        events.push(['is-git'])
        return true
      },
    }
    const useCase = createMemoryFileOptionsUseCase(memoryFiles)

    expect(
      useCase.build([
        {
          path: '/auto/MEMORY.md',
          type: 'AutoMem',
          content: 'filtered',
        },
        {
          path: '/workspace/CLAUDE.md',
          type: 'Project',
          content: 'project',
        },
      ]),
    ).toEqual([
      {
        label: 'Project memory',
        value: '/workspace/CLAUDE.md',
        description: 'Checked in at ./CLAUDE.md',
      },
      {
        label: 'User memory',
        value: '/home/user/.claude/CLAUDE.md',
        description: 'Saved in ~/.claude/CLAUDE.md',
      },
    ])
    expect(events).toEqual([
      ['user-path'],
      ['project-path'],
      ['display-path', '/workspace/CLAUDE.md'],
      ['is-git'],
      ['display-path', '/home/user/.claude/CLAUDE.md'],
      ['is-git'],
    ])
  })
})
