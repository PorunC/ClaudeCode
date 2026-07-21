import { describe, expect, test } from 'bun:test'
import {
  buildMemoryFileOptions,
  prepareMemorySelectionCandidates,
  type MemoryFileOptionInput,
} from './memoryFileOptions.js'

describe('memory file option domain model', () => {
  test('filters folder entrypoints and appends missing built-in files', () => {
    const existingFiles = [
      { path: '/managed/CLAUDE.md', type: 'Managed', content: 'managed' },
      { path: '/auto/MEMORY.md', type: 'AutoMem', content: 'auto' },
      { path: '/team/MEMORY.md', type: 'TeamMem', content: 'team' },
      { path: '/workspace/CLAUDE.md', type: 'Project', content: 'project' },
    ]

    expect(
      prepareMemorySelectionCandidates({
        existingFiles,
        userMemoryPath: '/home/user/.claude/CLAUDE.md',
        projectMemoryPath: '/workspace/CLAUDE.md',
      }),
    ).toEqual([
      {
        path: '/managed/CLAUDE.md',
        type: 'Managed',
        content: 'managed',
        exists: true,
      },
      {
        path: '/workspace/CLAUDE.md',
        type: 'Project',
        content: 'project',
        exists: true,
      },
      {
        path: '/home/user/.claude/CLAUDE.md',
        type: 'User',
        content: '',
        exists: false,
      },
    ])
    expect(existingFiles).toHaveLength(4)
    expect(existingFiles[0]).not.toHaveProperty('exists')
  })

  test('preserves built-in, imported, nested, and ordinary option copy', () => {
    const userMemoryPath = '/home/user/.claude/CLAUDE.md'
    const projectMemoryPath = '/workspace/CLAUDE.md'
    const files: MemoryFileOptionInput[] = [
      {
        file: { path: userMemoryPath, type: 'User', exists: true },
        displayPath: '~/.claude/CLAUDE.md',
        projectIsInGitRepo: true,
      },
      {
        file: { path: projectMemoryPath, type: 'Project', exists: true },
        displayPath: 'CLAUDE.md',
        projectIsInGitRepo: true,
      },
      {
        file: {
          path: '/workspace/.claude/rules/child.md',
          type: 'Project',
          parent: projectMemoryPath,
          exists: true,
        },
        displayPath: '.claude/rules/child.md',
        projectIsInGitRepo: true,
      },
      {
        file: {
          path: '/workspace/.claude/rules/grandchild.md',
          type: 'Project',
          parent: '/workspace/.claude/rules/child.md',
          exists: false,
        },
        displayPath: '.claude/rules/grandchild.md',
        projectIsInGitRepo: true,
      },
      {
        file: {
          path: '/workspace/nested/CLAUDE.md',
          type: 'Local',
          isNested: true,
          exists: true,
        },
        displayPath: 'nested/CLAUDE.md',
        projectIsInGitRepo: true,
      },
      {
        file: { path: '/etc/claude/CLAUDE.md', type: 'Managed', exists: true },
        displayPath: '/etc/claude/CLAUDE.md',
        projectIsInGitRepo: true,
      },
    ]

    expect(
      buildMemoryFileOptions({ files, userMemoryPath, projectMemoryPath }),
    ).toEqual([
      {
        label: 'User memory',
        value: userMemoryPath,
        description: 'Saved in ~/.claude/CLAUDE.md',
      },
      {
        label: 'Project memory',
        value: projectMemoryPath,
        description: 'Checked in at ./CLAUDE.md',
      },
      {
        label: 'L .claude/rules/child.md',
        value: '/workspace/.claude/rules/child.md',
        description: '@-imported',
      },
      {
        label: '  L .claude/rules/grandchild.md (new)',
        value: '/workspace/.claude/rules/grandchild.md',
        description: '@-imported',
      },
      {
        label: 'nested/CLAUDE.md',
        value: '/workspace/nested/CLAUDE.md',
        description: 'dynamically loaded',
      },
      {
        label: '/etc/claude/CLAUDE.md',
        value: '/etc/claude/CLAUDE.md',
        description: '',
      },
    ])
  })

  test('uses the non-Git project description unchanged', () => {
    const projectMemoryPath = '/workspace/CLAUDE.md'
    expect(
      buildMemoryFileOptions({
        files: [
          {
            file: {
              path: projectMemoryPath,
              type: 'Project',
              exists: false,
            },
            displayPath: 'CLAUDE.md',
            projectIsInGitRepo: false,
          },
        ],
        userMemoryPath: '/home/user/.claude/CLAUDE.md',
        projectMemoryPath,
      }),
    ).toEqual([
      {
        label: 'Project memory',
        value: projectMemoryPath,
        description: 'Saved in ./CLAUDE.md',
      },
    ])
  })
})
