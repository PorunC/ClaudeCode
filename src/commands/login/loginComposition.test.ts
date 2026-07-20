import { expect, test } from 'bun:test'

test('login receives auth refresh use cases through its command context', async () => {
  const [
    loginSource,
    commandTypesSource,
    queryEngineSource,
    replSource,
    managedSettingsBootstrapSource,
    permissionGateBootstrapSource,
  ] = await Promise.all([
    Bun.file(new URL('./login.tsx', import.meta.url)).text(),
    Bun.file(new URL('../../types/command.ts', import.meta.url)).text(),
    Bun.file(new URL('../../QueryEngine.ts', import.meta.url)).text(),
    Bun.file(new URL('../../screens/REPL.tsx', import.meta.url)).text(),
    Bun.file(
      new URL('../../bootstrap/remoteManagedSettings.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../../bootstrap/permissionModeGateRefresh.ts', import.meta.url),
    ).text(),
  ])

  expect(loginSource).not.toContain(
    "from '../../bootstrap/remoteManagedSettings.js'",
  )
  expect(loginSource).toContain(
    'void context.refreshRemoteManagedSettings()',
  )
  expect(loginSource).toContain(
    'context.refreshPermissionModeGatesAfterAuth()',
  )
  expect(loginSource).not.toContain('bun:bundle')
  expect(loginSource).not.toContain('bypassPermissionsKillswitch.js')
  expect(commandTypesSource).toContain(
    'refreshRemoteManagedSettings: () => Promise<void>',
  )
  expect(commandTypesSource).toContain(
    'refreshPermissionModeGatesAfterAuth: () => void',
  )
  expect(
    queryEngineSource.match(/^\s+refreshRemoteManagedSettings,$/gm),
  ).toHaveLength(2)
  expect(
    queryEngineSource.match(
      /^\s+refreshPermissionModeGatesAfterAuth: \(\) =>$/gm,
    ),
  ).toHaveLength(2)
  expect(replSource).toContain(
    "from '../bootstrap/remoteManagedSettings.js'",
  )
  expect(replSource).toContain('      refreshRemoteManagedSettings,')
  expect(replSource).toContain(
    "from '../bootstrap/permissionModeGateRefresh.js'",
  )
  expect(replSource).toContain(
    '      refreshPermissionModeGatesAfterAuth: () =>',
  )
  expect(managedSettingsBootstrapSource).toContain(
    'requestManagedSettingsApproval',
  )
  expect(managedSettingsBootstrapSource).toContain('gracefulShutdownSync(1)')
  expect(permissionGateBootstrapSource).toContain(
    "feature('TRANSCRIPT_CLASSIFIER')",
  )
  expect(permissionGateBootstrapSource).toContain('require(')
  expect(permissionGateBootstrapSource).toContain(
    'bypassPermissionsKillswitch.js',
  )
})
