import { describe, expect, test } from 'bun:test'
import { assessWorkspaceDirectoryCandidate } from './workspaceDirectory.js'

describe('workspace directory domain rules', () => {
  test('maps filesystem classifications without running containment checks', () => {
    for (const [pathKind, resultType] of [
      ['notFound', 'pathNotFound'],
      ['notADirectory', 'notADirectory'],
    ] as const) {
      let containmentChecks = 0
      expect(
        assessWorkspaceDirectoryCandidate(
          {
            directoryPath: './candidate',
            absolutePath: '/workspace/candidate',
            pathKind,
            workingDirectories: ['/workspace'],
          },
          () => {
            containmentChecks++
            return true
          },
        ),
      ).toEqual({
        resultType,
        directoryPath: './candidate',
        absolutePath: '/workspace/candidate',
      })
      expect(containmentChecks).toBe(0)
    }
  })

  test('reports the first existing directory that already contains the path', () => {
    const checks: string[] = []
    expect(
      assessWorkspaceDirectoryCandidate(
        {
          directoryPath: '../shared',
          absolutePath: '/shared',
          pathKind: 'directory',
          workingDirectories: ['/project', '/shared', '/later'],
        },
        (_path, workingDirectory) => {
          checks.push(workingDirectory)
          return workingDirectory === '/shared'
        },
      ),
    ).toEqual({
      resultType: 'alreadyInWorkingDirectory',
      directoryPath: '../shared',
      workingDir: '/shared',
    })
    expect(checks).toEqual(['/project', '/shared'])
  })

  test('accepts a directory outside every existing working directory', () => {
    expect(
      assessWorkspaceDirectoryCandidate(
        {
          directoryPath: '../external',
          absolutePath: '/external',
          pathKind: 'directory',
          workingDirectories: ['/project'],
        },
        () => false,
      ),
    ).toEqual({ resultType: 'success', absolutePath: '/external' })
  })
})
