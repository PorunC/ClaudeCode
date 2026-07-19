import { describe, expect, test } from 'bun:test'
import * as legacy from '../utils/attachments.js'
import type { ToolUseContext } from '../Tool.js'
import { createFileStateCacheWithSizeLimit } from '../utils/fileStateCache.js'
import {
  createMemoryFilesToAttachments,
  getDirectoriesToProcess,
} from './nestedMemoryAttachments.js'

describe('nested memory attachment composition', () => {
  test('preserves parent-to-child directory traversal order', () => {
    expect(
      getDirectoriesToProcess(
        '/workspace/project/src/nested/file.ts',
        '/workspace/project',
      ),
    ).toEqual({
      nestedDirs: ['/workspace/project/src', '/workspace/project/src/nested'],
      cwdLevelDirs: ['/workspace', '/workspace/project'],
    })
  })

  test('deduplicates memory files and preserves the legacy facade identities', () => {
    const memoryFile = {
      path: '/workspace/project/src/CLAUDE.md',
      type: 'Project' as const,
      content: 'Use the project instructions.',
    }
    const context = {
      readFileState: createFileStateCacheWithSizeLimit(10),
      loadedNestedMemoryPaths: new Set<string>(),
    } as unknown as ToolUseContext

    const memoryFilesToAttachments = createMemoryFilesToAttachments({
      getCwd: () => '/workspace/project',
      now: () => 123,
      hasInstructionsLoadedHook: () => false,
      executeInstructionsLoadedHooks: async () => {},
    })
    const first = memoryFilesToAttachments([memoryFile], context)
    const second = memoryFilesToAttachments([memoryFile], context)

    expect(first).toHaveLength(1)
    expect(first[0]).toMatchObject({
      type: 'nested_memory',
      path: memoryFile.path,
      content: memoryFile,
    })
    expect(second).toEqual([])
    expect(context.readFileState.has(memoryFile.path)).toBe(true)
    expect(context.loadedNestedMemoryPaths).toContain(memoryFile.path)
    expect(legacy.getDirectoriesToProcess).toBe(getDirectoriesToProcess)
    expect(typeof legacy.memoryFilesToAttachments).toBe('function')
  })
})
