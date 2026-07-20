import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('injects tool lifecycle hooks through every tool execution path', () => {
  const querySource = readFileSync(
    new URL('../queryRuntime.ts', import.meta.url),
    'utf8',
  )
  const streamingSource = readFileSync(
    new URL(
      '../infrastructure/tools/StreamingToolExecutor.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const orchestrationSource = readFileSync(
    new URL('../infrastructure/tools/toolOrchestration.ts', import.meta.url),
    'utf8',
  )
  const executionSource = readFileSync(
    new URL('../infrastructure/tools/toolExecution.ts', import.meta.url),
    'utf8',
  )
  const helperSource = readFileSync(
    new URL('../utils/queryHelpers.ts', import.meta.url),
    'utf8',
  )
  const engineSource = readFileSync(
    new URL('../QueryEngine.ts', import.meta.url),
    'utf8',
  )

  expect(querySource.match(/deps\.toolLifecycleHooks/g)).toHaveLength(4)
  expect(streamingSource).toContain('this.hookRuntime')
  expect(orchestrationSource).toContain('hookRuntime: ToolExecutionHookRuntime')
  expect(executionSource).toContain('hookRuntime.executePermissionDenied({')
  expect(helperSource).toContain('hookRuntime: ToolExecutionHookRuntime')
  expect(engineSource).toContain(
    'const queryDeps = this.config.deps ?? loadProductionQueryDeps()',
  )
  expect(engineSource).toContain('queryDeps.toolLifecycleHooks')
})

test('keeps concrete Hook ownership out of tool infrastructure', () => {
  for (const relativePath of [
    '../infrastructure/tools/toolHooks.ts',
    '../infrastructure/tools/toolExecution.ts',
  ]) {
    const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === '../../utils/hooks.js',
      ),
    ).toBe(false)
    expect(source).toContain('ToolExecutionHookRuntime')
  }
})

test('keeps production Hook composition lazy at the QueryDeps boundary', () => {
  const source = readFileSync(new URL('./queryDeps.ts', import.meta.url), 'utf8')
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'dynamic-import' &&
        imported.path === './toolLifecycleHooks.js',
    ),
  ).toBe(true)
  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === './toolLifecycleHooks.js',
    ),
  ).toBe(false)
})
