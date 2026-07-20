import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { ToolUseContext } from '../../Tool.js'
import {
  createPostCompactFileAttachments,
  POST_COMPACT_MAX_TOKENS_PER_FILE,
  type CompactAttachmentServices,
} from './compact.js'

describe('compact attachment composition', () => {
  test('uses the injected file attachment generator with the established limits', async () => {
    const filename = '/tmp/compact-source.ts'
    const calls: Parameters<
      CompactAttachmentServices['generateFileAttachment']
    >[] = []
    const generateFileAttachment: CompactAttachmentServices['generateFileAttachment'] =
      async (...args) => {
        calls.push(args)
        return {
          type: 'compact_file_reference',
          filename,
          displayPath: 'compact-source.ts',
        }
      }

    const attachments = await createPostCompactFileAttachments(
      { [filename]: { content: 'source', timestamp: 1 } },
      { agentId: undefined } as ToolUseContext,
      5,
      [],
      generateFileAttachment,
    )

    expect(calls).toHaveLength(1)
    expect(calls[0]?.[0]).toBe(filename)
    expect(calls[0]?.[1]).toMatchObject({
      fileReadingLimits: { maxTokens: POST_COMPACT_MAX_TOKENS_PER_FILE },
    })
    expect(calls[0]?.slice(2, 5)).toEqual([
      'tengu_post_compact_file_restore_success',
      'tengu_post_compact_file_restore_error',
      'compact',
    ])
    expect(attachments).toHaveLength(1)
    expect(attachments[0]?.attachment).toEqual({
      type: 'compact_file_reference',
      filename,
      displayPath: 'compact-source.ts',
    })
  })

  test('loads the attachment facade only at production boundaries', () => {
    const compactSource = readFileSync(
      new URL('./compact.ts', import.meta.url),
      'utf8',
    )
    const compactImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      compactSource,
    )

    expect(
      compactImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../utils/attachments.js',
      ),
    ).toBe(false)
    expect(
      compactImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../utils/attachments.js',
      ),
    ).toBe(true)

    for (const [relativePath, attachmentImport] of [
      ['../../bootstrap/queryDeps.ts', '../utils/attachments.js'],
      ['../../commands/compact/compact.ts', '../../utils/attachments.js'],
      ['../../screens/REPL.tsx', '../utils/attachments.js'],
      ['../../utils/swarm/inProcessRunner.ts', '../attachments.js'],
    ] as const) {
      const callerSource = readFileSync(
        new URL(relativePath, import.meta.url),
        'utf8',
      )
      const callerImports = new Bun.Transpiler({
        loader: relativePath.endsWith('.tsx') ? 'tsx' : 'ts',
      }).scanImports(callerSource)

      expect(
        callerImports.some(
          imported =>
            imported.kind === 'import-statement' &&
            imported.path === attachmentImport,
        ),
      ).toBe(true)
    }
  })
})
