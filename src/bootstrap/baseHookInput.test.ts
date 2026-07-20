import { expect, test } from 'bun:test'
import { createBaseHookInput as compatibilityCreateBaseHookInput } from '../utils/hooks.js'
import { createBaseHookInput } from './baseHookInput.js'

test('base hook input facade preserves its signature and layer boundary', async () => {
  expect(createBaseHookInput.length).toBe(3)
  expect(compatibilityCreateBaseHookInput).toBe(createBaseHookInput)

  const [applicationSource, bootstrapSource, facadeSource] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/createBaseHookInput.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./baseHookInput.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('sessionStorage')
  expect(applicationSource).not.toContain("from 'fs'")
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/application/hooks/createBaseHookInput.js')
  expect(bootstrapSource).toContain('./sessionTranscriptPaths.js')
  expect(facadeSource).toContain("from '../bootstrap/baseHookInput.js'")
  expect(facadeSource).not.toContain('export function createBaseHookInput(')
})
