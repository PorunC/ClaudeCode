import { expect, test } from 'bun:test'
import { summarizeHookRunTelemetry } from './hookRunTelemetry.js'

test('Hook telemetry composition protects marketplace identity at Bootstrap', async () => {
  expect(summarizeHookRunTelemetry.length).toBe(1)
  expect(
    summarizeHookRunTelemetry([
      {
        hook: { type: 'command' },
        pluginId: 'formatter@claude-code-plugins',
      },
      {
        hook: { type: 'http' },
        pluginId: 'private@company-marketplace',
      },
    ]),
  ).toEqual({
    userHookCount: 2,
    hookTypeCounts: { command: 1, http: 1 },
    pluginHookCounts: {
      'formatter@claude-code-plugins': 1,
      'third-party': 1,
    },
  })

  const [
    domainSource,
    bootstrapSource,
    batchSource,
    facadeSource,
    stopBootstrapSource,
  ] =
    await Promise.all([
      Bun.file(
        new URL('../domain/hooks/runTelemetry.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookRunTelemetry.ts', import.meta.url)).text(),
      Bun.file(new URL('./hooksInRepl.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
    ])

  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/domain/hooks/runTelemetry.js')
  expect(bootstrapSource).toContain('/utils/plugins/schemas.js')
  expect(batchSource).toContain("from './hookRunTelemetry.js'")
  expect(stopBootstrapSource).toContain("from './hooksInRepl.js'")
  expect(facadeSource).not.toContain(
    "from '../bootstrap/hookRunTelemetry.js'",
  )
  expect(facadeSource).not.toContain('ALLOWED_OFFICIAL_MARKETPLACE_NAMES')
  expect(facadeSource).not.toContain('function isInternalHook')
  expect(facadeSource).not.toContain('function getPluginHookCounts')
  expect(facadeSource).not.toContain('function getHookTypeCounts')
})
