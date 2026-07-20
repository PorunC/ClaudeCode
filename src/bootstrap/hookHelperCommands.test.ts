import { expect, test } from 'bun:test'
import {
  executeFileSuggestionCommand,
  executeStatusLineCommand,
} from './hookHelperCommands.js'

test('helper command facades preserve signatures and production composition', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeStatusLineCommand).toBe(
    executeStatusLineCommand,
  )
  expect(compatibility.executeFileSuggestionCommand).toBe(
    executeFileSuggestionCommand,
  )
  expect(executeStatusLineCommand.length).toBe(2)
  expect(executeFileSuggestionCommand.length).toBe(2)

  const [applicationSource, domainSource, bootstrapSource, facadeSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/runHookHelperCommands.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../domain/hooks/helperCommandOutput.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')

  expect(applicationSource).toContain('/domain/hooks/helperCommandOutput.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('AbortSignal.timeout')
  expect(applicationSource).not.toContain('randomUUID')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runHookHelperCommands.js',
  )
  expect(bootstrapSource).toContain("from './executeCommandHook.js'")
  expect(bootstrapSource).toContain("from './hookTrust.js'")
  expect(bootstrapSource).toContain('shouldAllowManagedHooksOnly')
  expect(bootstrapSource).toContain('shouldDisableAllHooksIncludingManaged')
  expect(bootstrapSource).toContain("getSettingsForSource('policySettings')")
  expect(bootstrapSource).toContain('getSettings_DEPRECATED()')
  expect(bootstrapSource).toContain('createTimeoutSignal: AbortSignal.timeout')
  expect(bootstrapSource).toContain('serializeInput: input => jsonStringify(input)')
  expect(bootstrapSource).toContain('createId: randomUUID')
  expect(bootstrapSource).toContain('log: logForDebugging')
  expect(bootstrapSource.match(/executeCommandHook\(/g)).toHaveLength(1)
  expect(bootstrapSource).toContain(
    "return { type: 'command', command: fileSuggestion.command }",
  )

  expect(facadeSource).toContain("from '../bootstrap/hookHelperCommands.js'")
  expect(facadeSource).not.toContain(
    'export async function executeStatusLineCommand(',
  )
  expect(facadeSource).not.toContain(
    'export async function executeFileSuggestionCommand(',
  )
  expect(facadeSource).not.toContain("getSettingsForSource('policySettings')")
  expect(facadeSource).not.toContain('AbortSignal.timeout')
})
