import { describe, expect, test } from 'bun:test'
import {
  getAtMentionedFileAttachments,
  type AtMentionedFileAttachmentDependencies,
  type AtMentionedFileAttachmentsInput,
} from './atMentionedFileAttachments.js'

type PermissionContext = { denied: boolean }
type TestContext = { id: string }
type FileAttachment = { type: 'file'; filename: string; offset?: number; limit?: number }

function input(
  overrides: Partial<
    AtMentionedFileAttachmentsInput<TestContext, PermissionContext>
  > = {},
): AtMentionedFileAttachmentsInput<TestContext, PermissionContext> {
  return {
    content: '@notes.md#L2-4',
    context: { id: 'context' },
    permissionContext: { denied: false },
    ...overrides,
  }
}

function dependencies(
  overrides: Partial<
    AtMentionedFileAttachmentDependencies<
      TestContext,
      PermissionContext,
      FileAttachment
    >
  > = {},
): AtMentionedFileAttachmentDependencies<
  TestContext,
  PermissionContext,
  FileAttachment
> {
  return {
    expandPath: filename => `/workspace/${filename}`,
    isFileReadDenied: (_filename, permissionContext) => permissionContext.denied,
    stat: async () => ({ isDirectory: () => false }),
    readDirectory: async () => [],
    getDisplayPath: filename => filename.replace('/workspace/', ''),
    generateFileAttachment: async (filename, _context, options) => ({
      type: 'file',
      filename,
      offset: options.offset,
      limit: options.limit,
    }),
    reportDirectorySuccess: () => {},
    reportFileError: () => {},
    ...overrides,
  }
}

describe('at-mentioned file attachment application flow', () => {
  test('parses line ranges and delegates file generation with the same offsets', async () => {
    const result = await getAtMentionedFileAttachments(
      input(),
      dependencies(),
    )

    expect(result).toEqual([
      {
        type: 'file',
        filename: '/workspace/notes.md',
        offset: 2,
        limit: 3,
      },
    ])
  })

  test('projects directories in order and appends the established truncation marker', async () => {
    let reported = 0
    const result = await getAtMentionedFileAttachments(
      input({ content: '@src' }),
      dependencies({
        stat: async () => ({ isDirectory: () => true }),
        readDirectory: async () =>
          Array.from({ length: 1001 }, (_, index) => ({ name: `file-${index}` })),
        reportDirectorySuccess: () => reported++,
      }),
    )

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ type: 'directory', path: '/workspace/src' })
    expect(result[0]?.content.split('\n')).toHaveLength(1001)
    expect(result[0]?.content.endsWith('\u2026 and 1 more entries')).toBe(true)
    expect(reported).toBe(1)
  })

  test('does not read denied files and reports unexpected processing failures', async () => {
    let generated = 0
    let errors = 0
    const denied = await getAtMentionedFileAttachments(
      input({ permissionContext: { denied: true } }),
      dependencies({
        generateFileAttachment: async () => {
          generated++
          return null
        },
      }),
    )
    const failed = await getAtMentionedFileAttachments(
      input({ content: '@[invalid' }),
      dependencies({
        expandPath: () => {
          throw new Error('bad path')
        },
        reportFileError: () => errors++,
      }),
    )

    expect(denied).toEqual([])
    expect(failed).toEqual([])
    expect(generated).toBe(0)
    expect(errors).toBe(1)
  })
})
