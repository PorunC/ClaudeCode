import { describe, expect, test } from 'bun:test'
import { getEmptyToolPermissionContext } from '../../Tool.js'
import {
  generateFileAttachment,
  type FileAttachmentGenerationDependencies,
  type FileAttachmentReadContext,
} from './fileAttachmentGeneration.js'

function createContext(): FileAttachmentReadContext {
  return {
    getAppState: () => ({
      toolPermissionContext: getEmptyToolPermissionContext(),
    }),
    readFileState: { get: () => undefined },
  }
}

describe('file attachment generation infrastructure', () => {
  test('delegates validation and reading while preserving input order', async () => {
    const trace: string[] = []
    const dependencies: FileAttachmentGenerationDependencies<string> = {
      async validateFile(input) {
        trace.push(`validate:${input.offset}:${input.limit}`)
        return { result: true }
      },
      async readFile(input) {
        trace.push(`read:${input.offset}:${input.limit}`)
        return { data: 'file contents' }
      },
      maxLines: 3,
      isReadLimitError: () => false,
    }

    await expect(
      generateFileAttachment(
        'notes.md',
        createContext(),
        'read_success',
        'read_error',
        'compact',
        dependencies,
        { offset: 2, limit: 4 },
      ),
    ).resolves.toMatchObject({
      type: 'file',
      filename: 'notes.md',
      content: 'file contents',
    })
    expect(trace).toEqual(['validate:2:4', 'read:2:4'])
  })

  test('uses the compact reference fallback for read-limit failures', async () => {
    const dependencies: FileAttachmentGenerationDependencies<string> = {
      validateFile: async () => ({ result: true }),
      readFile: async () => {
        throw new Error('limit')
      },
      maxLines: 3,
      isReadLimitError: error => error instanceof Error,
    }

    await expect(
      generateFileAttachment(
        'large.md',
        createContext(),
        'read_success',
        'read_error',
        'compact',
        dependencies,
      ),
    ).resolves.toMatchObject({
      type: 'compact_file_reference',
      filename: 'large.md',
    })
  })
})
