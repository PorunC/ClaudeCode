import { describe, expect, test } from 'bun:test'
import {
  getNestedMemoryAttachments,
  type NestedMemoryAttachmentFlowDependencies,
  type NestedMemoryAttachmentFlowInput,
  type NestedMemoryFile,
} from './nestedMemoryAttachmentFlow.js'

type MemoryFile = NestedMemoryFile & { path: string; type: string }
type Attachment = { path: string; source: string }

function input(
  overrides: Partial<NestedMemoryAttachmentFlowInput<string, boolean>> = {},
): NestedMemoryAttachmentFlowInput<string, boolean> {
  return {
    filePath: '/workspace/src/app.ts',
    context: 'context',
    permissionContext: true,
    ...overrides,
  }
}

function dependencies(
  overrides: Partial<
    NestedMemoryAttachmentFlowDependencies<
      string,
      boolean,
      MemoryFile,
      Attachment
    >
  > = {},
): NestedMemoryAttachmentFlowDependencies<
  string,
  boolean,
  MemoryFile,
  Attachment
> {
  const file = (path: string, type: string): MemoryFile => ({ path, type })
  return {
    isPathAllowed: () => true,
    getOriginalCwd: () => '/workspace',
    getManagedAndUserConditionalRules: async () => [
      file('managed.md', 'Managed'),
    ],
    getDirectoriesToProcess: () => ({
      nestedDirs: ['/workspace/src', '/workspace/src/app'],
      cwdLevelDirs: ['/workspace'],
    }),
    shouldSkipProjectLevel: () => false,
    getMemoryFilesForNestedDirectory: async directory => [
      file(`${directory}/CLAUDE.md`, 'Project'),
      file(`${directory}/local.md`, 'Local'),
    ],
    getConditionalRulesForCwdLevelDirectory: async directory => [
      file(`${directory}/rule.md`, 'User'),
    ],
    toAttachments: (memoryFiles, _context, trigger) =>
      memoryFiles.map(memoryFile => ({
        path: memoryFile.path,
        source: `${trigger}:${memoryFile.type}`,
      })),
    reportError: () => {},
    ...overrides,
  }
}

describe('nested memory attachment application flow', () => {
  test('preserves managed, nested, and cwd-level source order', async () => {
    const result = await getNestedMemoryAttachments(
      input(),
      dependencies(),
    )

    expect(result.map(attachment => attachment.path)).toEqual([
      'managed.md',
      '/workspace/src/CLAUDE.md',
      '/workspace/src/local.md',
      '/workspace/src/app/CLAUDE.md',
      '/workspace/src/app/local.md',
      '/workspace/rule.md',
    ])
  })

  test('filters project and local sources when the rollout gate is enabled', async () => {
    const result = await getNestedMemoryAttachments(
      input(),
      dependencies({ shouldSkipProjectLevel: () => true }),
    )

    expect(result.map(attachment => attachment.path)).toEqual([
      'managed.md',
      '/workspace/rule.md',
    ])
  })

  test('reads the project gate after managed rules and directory discovery', async () => {
    const trace: string[] = []
    await getNestedMemoryAttachments(
      input(),
      dependencies({
        getManagedAndUserConditionalRules: async () => {
          trace.push('managed')
          return []
        },
        getDirectoriesToProcess: () => {
          trace.push('directories')
          return { nestedDirs: [], cwdLevelDirs: [] }
        },
        shouldSkipProjectLevel: () => {
          trace.push('gate')
          return false
        },
      }),
    )

    expect(trace).toEqual(['managed', 'directories', 'gate'])
  })

  test('short-circuits disallowed paths and reports partial-load failures', async () => {
    let calls = 0
    let reported: unknown
    const denied = await getNestedMemoryAttachments(
      input(),
      dependencies({
        isPathAllowed: () => false,
        getManagedAndUserConditionalRules: async () => {
          calls++
          return []
        },
      }),
    )
    const failed = await getNestedMemoryAttachments(
      input(),
      dependencies({
        getMemoryFilesForNestedDirectory: async () => {
          throw new Error('rules unavailable')
        },
        reportError: error => {
          reported = error
        },
      }),
    )

    expect(denied).toEqual([])
    expect(calls).toBe(0)
    expect(failed).toEqual([{ path: 'managed.md', source: '/workspace/src/app.ts:Managed' }])
    expect(reported).toBeInstanceOf(Error)
  })
})
