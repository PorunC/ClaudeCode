import { expect, test } from 'bun:test'
import {
  executeInstructionsLoadedHooks,
  hasInstructionsLoadedHook,
} from './instructionsLoadedHooks.js'

test('InstructionsLoaded facade preserves signatures and composition', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.hasInstructionsLoadedHook).toBe(
    hasInstructionsLoadedHook,
  )
  expect(compatibility.executeInstructionsLoadedHooks).toBe(
    executeInstructionsLoadedHooks,
  )
  expect(hasInstructionsLoadedHook.length).toBe(0)
  expect(executeInstructionsLoadedHooks.length).toBe(4)

  const [
    applicationSource,
    bootstrapSource,
    facadeSource,
    claudemdSource,
    attachmentsSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../application/hooks/instructionsLoaded.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./instructionsLoadedHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/claudemd.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/attachments.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
  expect(applicationSource).toContain('void runtime.executeInstructionsLoadedHooks(')

  expect(bootstrapSource).toContain(
    '/application/hooks/instructionsLoaded.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain("from './state.js'")
  expect(bootstrapSource).toContain('getHooksConfigFromSnapshot')
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain(
    "from '../bootstrap/instructionsLoadedHooks.js'",
  )
  expect(facadeSource).not.toContain(
    'export function hasInstructionsLoadedHook(',
  )
  expect(facadeSource).not.toContain(
    'export async function executeInstructionsLoadedHooks(',
  )
  expect(facadeSource).not.toContain('InstructionsLoadedHookInput')
  expect(claudemdSource).toContain(
    "from '../application/hooks/instructionsLoaded.js'",
  )

  const attachmentsImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
    attachmentsSource,
  )
  expect(
    attachmentsImports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === '../bootstrap/instructionsLoadedHooks.js',
    ),
  ).toBe(true)
  expect(
    attachmentsImports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === './hooks.js',
    ),
  ).toBe(false)
})
