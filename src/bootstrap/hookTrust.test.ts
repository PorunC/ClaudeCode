import { expect, test } from 'bun:test'
import { shouldSkipHookDueToTrust as compatibilityTrustGate } from '../utils/hooks.js'
import { shouldSkipHookDueToTrust } from './hookTrust.js'

test('hook trust facade preserves its signature and layer boundary', async () => {
  expect(shouldSkipHookDueToTrust.length).toBe(0)
  expect(compatibilityTrustGate).toBe(shouldSkipHookDueToTrust)

  const [
    applicationSource,
    bootstrapSource,
    outsideReplSource,
    replBatchSource,
    helperCommandsSource,
    facadeSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../application/hooks/hookTrust.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./hookTrust.ts', import.meta.url)).text(),
    Bun.file(new URL('./hooksOutsideRepl.ts', import.meta.url)).text(),
    Bun.file(new URL('./hooksInRepl.ts', import.meta.url)).text(),
    Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('checkHasTrustDialogAccepted')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/application/hooks/hookTrust.js')
  expect(bootstrapSource).toContain("from '../utils/config.js'")
  expect(bootstrapSource).toContain("from './state.js'")
  expect(outsideReplSource).toContain("from './hookTrust.js'")
  expect(outsideReplSource).toContain(
    'shouldSkipDueToTrust: shouldSkipHookDueToTrust',
  )
  expect(replBatchSource).toContain(
    'shouldSkipDueToTrust: shouldSkipHookDueToTrust',
  )
  expect(helperCommandsSource).toContain("from './hookTrust.js'")
  expect(helperCommandsSource).toContain(
    'shouldSkipDueToTrust: shouldSkipHookDueToTrust',
  )
  expect(facadeSource).toContain("from '../bootstrap/hookTrust.js'")
  expect(facadeSource).not.toContain(
    'export function shouldSkipHookDueToTrust()',
  )
  expect(facadeSource).not.toContain(
    'if (shouldSkipHookDueToTrust())',
  )
})
