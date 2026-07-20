import { expect, test } from 'bun:test'

test('Hook blocking error contract has one Domain owner and stable facades', async () => {
  const [
    canonicalSource,
    interpretationSource,
    agentPortSource,
    legacyTypesSource,
    hookFacadeSource,
    blockingFeedbackSource,
    aggregateSource,
    parseElicitationSource,
    runElicitationSource,
    processOutputSource,
    attachmentsSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../domain/hooks/hookBlockingError.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL(
        '../domain/hooks/hookOutputInterpretation.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL('../application/ports/agentHook.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../types/hooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../domain/hooks/blockingFeedback.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL(
        '../application/hooks/aggregateHookResults.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL(
        '../application/hooks/parseElicitationHookOutput.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL(
        '../application/hooks/runElicitationHooks.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL(
        '../application/hooks/processHookOutput.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('../utils/attachments.ts', import.meta.url)).text(),
  ])

  expect(canonicalSource).toContain('export type HookBlockingError = {')
  expect(canonicalSource).toContain('blockingError: string')
  expect(canonicalSource).toContain('command: string')
  expect(canonicalSource).not.toContain('/application/')
  expect(canonicalSource).not.toContain('/bootstrap/')
  expect(canonicalSource).not.toContain('/infrastructure/')
  expect(canonicalSource).not.toContain('/utils/')
  expect(canonicalSource).not.toContain('process.')
  expect(canonicalSource).not.toContain('Bun.')

  expect(interpretationSource).toContain('./hookBlockingError.js')
  for (const compatibilitySource of [
    agentPortSource,
    legacyTypesSource,
    hookFacadeSource,
  ]) {
    expect(compatibilitySource).toContain('/domain/hooks/hookBlockingError.js')
  }
  for (const compatibilitySource of [
    interpretationSource,
    agentPortSource,
    legacyTypesSource,
    hookFacadeSource,
  ]) {
    expect(compatibilitySource).not.toContain(
      'export type HookBlockingError = {',
    )
    expect(compatibilitySource).not.toContain(
      'export interface HookBlockingError {',
    )
  }

  expect(blockingFeedbackSource).toContain('./hookBlockingError.js')
  for (const consumerSource of [
    aggregateSource,
    parseElicitationSource,
    runElicitationSource,
    processOutputSource,
    attachmentsSource,
  ]) {
    expect(consumerSource).toContain('/domain/hooks/hookBlockingError.js')
  }
})
