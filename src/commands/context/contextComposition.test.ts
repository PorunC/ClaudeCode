import { describe, expect, test } from 'bun:test'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import type { ContextUsageAnalysisDependencies } from '../../utils/contextUsageAnalysis.js'
import { createContextCommands } from './commandDefinitions.js'

describe('context command composition', () => {
  test('forwards one command catalog dependency to both command modes', async () => {
    const dependencies: ContextUsageAnalysisDependencies = {
      getSkillToolCommands: async () => [],
    }
    const received: ContextUsageAnalysisDependencies[] = []
    const { context, contextNonInteractive } = createContextCommands(
      dependencies,
      {
        async loadInteractive() {
          return {
            async call(_onDone, _context, injected) {
              received.push(injected)
              return null
            },
          } as never
        },
        async loadNonInteractive() {
          return {
            async call(_args, _context, injected) {
              received.push(injected)
              return { type: 'text', value: 'context' }
            },
          } as never
        },
      },
    )

    expect(context.type).toBe('local-jsx')
    if (context.type !== 'local-jsx') throw new Error('unexpected command type')
    const interactive = await context.load()
    await interactive.call(
      (() => {}) as LocalJSXCommandOnDone,
      {} as never,
      '',
    )

    expect(contextNonInteractive.type).toBe('local')
    if (contextNonInteractive.type !== 'local') {
      throw new Error('unexpected command type')
    }
    const nonInteractive = await contextNonInteractive.load()
    expect(await nonInteractive.call('', {} as never)).toEqual({
      type: 'text',
      value: 'context',
    })
    expect(received).toEqual([dependencies, dependencies])
  })

  test('keeps historical entry points while production uses their owners', async () => {
    const [legacyAnalysis, analysis, legacyInteractive, legacyNonInteractive] =
      await Promise.all([
        import('../../utils/analyzeContext.js'),
        import('../../utils/contextUsageAnalysis.js'),
        import('./context.js'),
        import('./context-noninteractive.js'),
      ])

    expect(legacyAnalysis.analyzeContextUsage.length).toBe(9)
    expect(legacyAnalysis.countMcpToolTokens).toBe(analysis.countMcpToolTokens)
    expect(legacyAnalysis.countToolDefinitionTokens).toBe(
      analysis.countToolDefinitionTokens,
    )
    expect(legacyInteractive.call.length).toBe(2)
    expect(legacyNonInteractive.collectContextData.length).toBe(1)
    expect(legacyNonInteractive.call.length).toBe(2)

    const [registry, definitions, analysisCore, interactive, nonInteractive] =
      await Promise.all([
        Bun.file(new URL('../../commands.ts', import.meta.url)).text(),
        Bun.file(new URL('./commandDefinitions.ts', import.meta.url)).text(),
        Bun.file(
          new URL('../../utils/contextUsageAnalysis.ts', import.meta.url),
        ).text(),
        Bun.file(new URL('./contextCommand.tsx', import.meta.url)).text(),
        Bun.file(
          new URL('./contextNonInteractiveCommand.ts', import.meta.url),
        ).text(),
      ])

    expect(registry).toContain(
      "from './commands/context/commandDefinitions.js'",
    )
    expect(registry).not.toContain("from './commands/context/index.js'")
    expect(definitions).not.toContain("from '../../commands.js'")
    expect(definitions).toContain("import('./contextCommand.js')")
    expect(definitions).toContain(
      "import('./contextNonInteractiveCommand.js')",
    )
    expect(analysisCore).not.toContain("from '../commands.js'")
    expect(analysisCore).toContain(
      "from '../domain/commands/commandIdentity.js'",
    )
    expect(analysisCore).toContain(
      'dependencies.getSkillToolCommands(getCwd())',
    )
    expect(interactive).toContain('/utils/contextUsageAnalysis.js')
    expect(interactive).not.toContain('/utils/analyzeContext.js')
    expect(interactive).not.toContain("from '../../commands.js'")
    expect(nonInteractive).toContain('/utils/contextUsageAnalysis.js')
    expect(nonInteractive).not.toContain('/utils/analyzeContext.js')
    expect(nonInteractive).not.toContain("from '../../commands.js'")
  })
})
