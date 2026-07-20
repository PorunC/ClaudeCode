import { expect, test } from 'bun:test'

test('login receives managed settings refresh through its command context', async () => {
  const [
    loginSource,
    commandTypesSource,
    queryEngineSource,
    replSource,
    bootstrapSource,
  ] = await Promise.all([
    Bun.file(new URL('./login.tsx', import.meta.url)).text(),
    Bun.file(new URL('../../types/command.ts', import.meta.url)).text(),
    Bun.file(new URL('../../QueryEngine.ts', import.meta.url)).text(),
    Bun.file(new URL('../../screens/REPL.tsx', import.meta.url)).text(),
    Bun.file(
      new URL('../../bootstrap/remoteManagedSettings.ts', import.meta.url),
    ).text(),
  ])

  expect(loginSource).not.toContain(
    "from '../../bootstrap/remoteManagedSettings.js'",
  )
  expect(loginSource).toContain(
    'void context.refreshRemoteManagedSettings()',
  )
  expect(commandTypesSource).toContain(
    'refreshRemoteManagedSettings: () => Promise<void>',
  )
  expect(
    queryEngineSource.match(/^\s+refreshRemoteManagedSettings,$/gm),
  ).toHaveLength(2)
  expect(replSource).toContain(
    "from '../bootstrap/remoteManagedSettings.js'",
  )
  expect(replSource).toContain('      refreshRemoteManagedSettings,')
  expect(bootstrapSource).toContain('requestManagedSettingsApproval')
  expect(bootstrapSource).toContain('gracefulShutdownSync(1)')
})
