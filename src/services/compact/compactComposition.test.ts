import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { ToolUseContext } from '../../Tool.js'
import * as compactFacade from './compact.js'
import * as compactCore from './compactCore.js'
import {
  createPostCompactFileAttachments,
  POST_COMPACT_MAX_TOKENS_PER_FILE,
  type CompactAttachmentServices,
} from './compactCore.js'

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

  test('preserves the compatibility surface and owner identities', () => {
    const composedExports = new Set([
      'compactConversation',
      'partialCompactConversation',
      'createPostCompactFileAttachments',
    ])
    const facadeExports = compactFacade as Record<string, unknown>
    const coreExports = compactCore as Record<string, unknown>

    expect(Object.keys(facadeExports).sort()).toEqual(
      Object.keys(coreExports).sort(),
    )
    for (const name of Object.keys(coreExports)) {
      if (!composedExports.has(name)) {
        expect(facadeExports[name]).toBe(coreExports[name])
      }
    }

    expect(compactFacade.compactConversation.length).toBe(5)
    expect(compactFacade.partialCompactConversation.length).toBe(5)
    expect(compactFacade.createPostCompactFileAttachments.length).toBe(3)
  })

  test('keeps concrete fork and attachment services outside the core', () => {
    const facadeSource = readFileSync(
      new URL('./compact.ts', import.meta.url),
      'utf8',
    )
    const coreSource = readFileSync(
      new URL('./compactCore.ts', import.meta.url),
      'utf8',
    )
    const facadeImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      facadeSource,
    )
    const coreImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      coreSource,
    )

    expect(
      coreImports.some(
        imported =>
          imported.path === '../../utils/attachments.js' ||
          imported.path === '../../utils/forkedAgent.js',
      ),
    ).toBe(false)
    expect(
      facadeImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../utils/attachments.js',
      ),
    ).toBe(true)
    expect(
      facadeImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../../utils/forkedAgent.js',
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

  test('production consumers import the compact core directly', () => {
    for (const relativePath of [
      '../../queryRuntime.ts',
      './autoCompact.ts',
      './sessionMemoryCompact.ts',
      '../../commands/compact/compact.ts',
      '../../screens/REPL.tsx',
      '../../utils/swarm/inProcessRunner.ts',
      '../../utils/processUserInput/processSlashCommand.tsx',
      '../../types/command.ts',
      '../../components/messages/AssistantTextMessage.tsx',
    ]) {
      const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')

      expect(source).toContain('compactCore.js')
      expect(source).not.toContain('/compact/compact.js')
      expect(source).not.toContain("from './compact.js'")
    }
  })
})
