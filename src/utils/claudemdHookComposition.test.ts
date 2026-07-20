import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'

describe('CLAUDE.md instruction hook composition', () => {
  test('requires main to compose the production hook runtime', () => {
    const claudemdSource = readFileSync(
      new URL('./claudemd.ts', import.meta.url),
      'utf8',
    )
    const claudemdImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      claudemdSource,
    )

    expect(
      claudemdImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './hooks.js',
      ),
    ).toBe(false)
    expect(
      claudemdImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './hooks.js',
      ),
    ).toBe(false)
    expect(claudemdSource).toContain(
      "from '../application/hooks/instructionsLoaded.js'",
    )
    expect(claudemdSource).toContain(
      "throw new Error('InstructionsLoaded hook runtime was not configured')",
    )

    const mainSource = readFileSync(
      new URL('../main.tsx', import.meta.url),
      'utf8',
    )
    const mainImports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(
      mainSource,
    )
    expect(mainSource).toContain(
      "configureInstructionsLoadedHookRuntime(() => import('./bootstrap/instructionsLoadedHooks.js'))",
    )
    expect(
      mainImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './bootstrap/instructionsLoadedHooks.js',
      ),
    ).toBe(true)
    expect(
      mainImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './utils/hooks.js',
      ),
    ).toBe(false)
    expect(mainSource).not.toContain(
      "configureInstructionsLoadedHookRuntime(() => import('./utils/hooks.js'))",
    )
  })
})
