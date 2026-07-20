import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'

describe('CLAUDE.md instruction hook composition', () => {
  test('keeps the compatibility runtime lazy while main owns production composition', () => {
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
    ).toBe(true)
    expect(claudemdSource).toContain(
      "from '../application/hooks/instructionsLoaded.js'",
    )

    const mainSource = readFileSync(
      new URL('../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      "configureInstructionsLoadedHookRuntime(() => import('./utils/hooks.js'))",
    )
  })
})
