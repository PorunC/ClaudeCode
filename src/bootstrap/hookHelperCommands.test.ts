import { expect, test } from 'bun:test'
import {
  executeFileSuggestionCommand,
  executeStatusLineCommand,
  hookHelperCommandRuntime,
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
  expect(hookHelperCommandRuntime.executeStatusLineCommand).toBe(
    executeStatusLineCommand,
  )
  expect(hookHelperCommandRuntime.executeFileSuggestionCommand).toBe(
    executeFileSuggestionCommand,
  )
  expect(hookHelperCommandRuntime.createBaseHookInput).toBe(
    compatibility.createBaseHookInput,
  )
  expect(Object.isFrozen(hookHelperCommandRuntime)).toBe(true)

  const [
    applicationSource,
    domainSource,
    portSource,
    bootstrapSource,
    facadeSource,
    presentationSource,
    launcherSource,
    dialogLaunchersSource,
    statusLineSource,
    fileSuggestionsSource,
    fileSuggestionInfrastructureSource,
    typeaheadSource,
    quickOpenSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/runHookHelperCommands.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL('../domain/hooks/helperCommandOutput.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../application/ports/hookHelperCommands.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL(
        '../presentation/hookHelperCommandRuntime.tsx',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('../replLauncher.tsx', import.meta.url)).text(),
    Bun.file(new URL('../dialogLaunchers.tsx', import.meta.url)).text(),
    Bun.file(new URL('../components/StatusLine.tsx', import.meta.url)).text(),
    Bun.file(new URL('../hooks/fileSuggestions.ts', import.meta.url)).text(),
    Bun.file(
      new URL(
        '../infrastructure/search/fileSuggestions.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('../hooks/useTypeahead.tsx', import.meta.url)).text(),
    Bun.file(new URL('../components/QuickOpenDialog.tsx', import.meta.url)).text(),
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

  expect(portSource).not.toContain('/bootstrap/')
  expect(portSource).not.toContain('/infrastructure/')
  expect(portSource).not.toContain('/presentation/')
  expect(portSource).not.toContain('process.')
  expect(portSource).not.toContain('Bun.')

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
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain('hookHelperCommandRuntime')
  expect(bootstrapSource).toContain('Object.freeze({')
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

  expect(presentationSource).toContain(
    '/application/ports/hookHelperCommands.js',
  )
  expect(presentationSource).not.toContain('/bootstrap/')
  expect(presentationSource).not.toContain('/infrastructure/')
  expect(launcherSource).toContain('/bootstrap/hookHelperCommands.js')
  expect(launcherSource).toContain('/presentation/hookHelperCommandRuntime.js')
  expect(launcherSource).toContain('HookHelperCommandRuntimeProvider')
  expect(dialogLaunchersSource).toContain('/bootstrap/hookHelperCommands.js')
  expect(dialogLaunchersSource).toContain(
    '/presentation/hookHelperCommandRuntime.js',
  )
  expect(dialogLaunchersSource).toContain('HookHelperCommandRuntimeProvider')
  expect(statusLineSource).toContain('useHookHelperCommandRuntime')
  expect(statusLineSource).not.toContain('/utils/hooks.js')
  expect(fileSuggestionInfrastructureSource).toContain(
    '/application/ports/hookHelperCommands.js',
  )
  expect(fileSuggestionInfrastructureSource).toContain(
    '/application/search/loadWorkspaceFileSuggestions.js',
  )
  expect(fileSuggestionInfrastructureSource).not.toContain('/components/')
  expect(fileSuggestionInfrastructureSource).not.toContain('react')
  expect(fileSuggestionsSource).toContain(
    '/infrastructure/search/fileSuggestions.js',
  )
  expect(typeaheadSource).toContain('useHookHelperCommandRuntime')
  expect(quickOpenSource).toContain(
    '/application/search/workspaceSearchRuntime.js',
  )
  expect(quickOpenSource).not.toContain('useHookHelperCommandRuntime')
  expect(quickOpenSource).not.toContain('generateFileSuggestions')
})
