import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'

describe('graceful shutdown hook composition', () => {
  test('requires entrypoints to inject the lazy hook runtime', () => {
    const shutdownSource = readFileSync(
      new URL('./gracefulShutdown.ts', import.meta.url),
      'utf8',
    )
    const shutdownImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      shutdownSource,
    )

    expect(
      shutdownImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './hooks.js',
      ),
    ).toBe(false)
    expect(
      shutdownImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './hooks.js',
      ),
    ).toBe(false)

    const initSource = readFileSync(
      new URL('../entrypoints/init.ts', import.meta.url),
      'utf8',
    )
    const initImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      initSource,
    )
    expect(
      initImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../utils/hooks.js',
      ),
    ).toBe(false)
    expect(
      initImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === '../bootstrap/sessionEndHooks.js',
      ),
    ).toBe(true)
    expect(initSource.replace(/\s+/g, ' ')).toContain(
      "}, () => import('../bootstrap/sessionEndHooks.js'), )",
    )

    const mainSource = readFileSync(
      new URL('../main.tsx', import.meta.url),
      'utf8',
    )
    const mainImports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(
      mainSource,
    )
    expect(
      mainImports.some(
        imported =>
          imported.kind === 'dynamic-import' &&
          imported.path === './bootstrap/sessionEndHooks.js',
      ),
    ).toBe(true)
    expect(mainSource.replace(/\s+/g, ' ')).toContain(
      "configureSessionEndHookRuntime(() => import('./bootstrap/sessionEndHooks.js'))",
    )
  })
})
