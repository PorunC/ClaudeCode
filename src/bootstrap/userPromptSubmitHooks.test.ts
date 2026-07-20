import { describe, expect, test } from 'bun:test'
import {
  createUserPromptSubmitHookRuntime,
  executeUserPromptSubmitHooks,
  userPromptSubmitHookRuntime,
} from './userPromptSubmitHooks.js'

describe('UserPromptSubmit Hook composition', () => {
  test('preserves the historical facade signature', async () => {
    const facade = await import('../utils/hooks.js')

    expect(createUserPromptSubmitHookRuntime.length).toBe(1)
    expect(executeUserPromptSubmitHooks.length).toBe(4)
    expect(facade.executeUserPromptSubmitHooks.length).toBe(4)
    expect(facade.executeUserPromptSubmitHooks).toBe(
      executeUserPromptSubmitHooks,
    )
    expect(userPromptSubmitHookRuntime.executeUserPromptSubmitHooks).toBe(
      executeUserPromptSubmitHooks,
    )
    expect(Object.isFrozen(userPromptSubmitHookRuntime)).toBe(true)
  })

  test('keeps protocol rules in Application and runtime wiring in Bootstrap', async () => {
    const [
      applicationSource,
      portSource,
      bootstrapSource,
      facadeSource,
      processUserInputSource,
      queryEngineSource,
      handlePromptSubmitSource,
    ] = await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/executeUserPromptSubmitHooks.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL(
          '../application/ports/userPromptSubmitHooks.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./userPromptSubmitHooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../utils/processUserInput/processUserInput.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('../QueryEngine.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../utils/handlePromptSubmit.ts', import.meta.url),
      ).text(),
    ])

    for (const source of [applicationSource, portSource]) {
      expect(source).not.toContain('/bootstrap/')
      expect(source).not.toContain('/infrastructure/')
      expect(source).not.toContain('/utils/')
      expect(source).not.toContain('/entrypoints/')
      expect(source).not.toContain('process.')
      expect(source).not.toContain('Bun.')
    }

    expect(bootstrapSource).toContain(
      '/application/hooks/executeUserPromptSubmitHooks.js',
    )
    expect(bootstrapSource).toContain("'./hookAvailability.js'")
    expect(bootstrapSource).toContain("'./hooksInRepl.js'")
    expect(bootstrapSource).toContain('getAppState')
    expect(bootstrapSource).toContain('getSessionId')
    expect(bootstrapSource).toContain("import('../query.js')")
    expect(bootstrapSource).toContain('/hooks/execAgentHook.js')
    expect(bootstrapSource).toContain('createProductionAgentHookExecutor(')
    expect(bootstrapSource).toContain('Object.freeze({')

    expect(facadeSource).toContain("'../bootstrap/userPromptSubmitHooks.js'")
    expect(facadeSource).toContain('export { executeUserPromptSubmitHooks }')
    expect(facadeSource).not.toContain(
      'createUserPromptSubmitHookRuntime(agentHookExecutor)',
    )
    expect(facadeSource).not.toContain(
      'export async function* executeUserPromptSubmitHooks',
    )
    expect(facadeSource).not.toContain('UserPromptSubmitHookInput')

    const processImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      processUserInputSource,
    )
    expect(
      processImports.some(imported => imported.path === '../hooks.js'),
    ).toBe(false)
    expect(processUserInputSource).toContain(
      'userPromptSubmitHookRuntime?: ProcessUserInputHookRuntime',
    )
    expect(processUserInputSource).toContain(
      "import('../../bootstrap/userPromptSubmitHooks.js')",
    )
    expect(processUserInputSource).toContain(
      'hookRuntime.executeUserPromptSubmitHooks(',
    )
    for (const source of [queryEngineSource, handlePromptSubmitSource]) {
      expect(source).toContain('/bootstrap/userPromptSubmitHooks.js')
      expect(source).toContain('userPromptSubmitHookRuntime,')
    }
  })
})
