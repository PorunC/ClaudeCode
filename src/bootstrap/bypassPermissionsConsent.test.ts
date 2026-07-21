import { expect, test } from 'bun:test'

test('keeps bypass-permissions side effects out of the dialog', async () => {
  const [componentSource, compositionSource, bootstrapSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../components/BypassPermissionsModeDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('../interactiveHelpers.tsx', import.meta.url)).text(),
      Bun.file(new URL('./bypassPermissionsConsent.ts', import.meta.url)).text(),
    ])

  expect(componentSource).not.toContain("from 'src/services/analytics/index.js'")
  expect(componentSource).not.toContain('updateSettingsForSource')
  expect(componentSource).not.toContain('gracefulShutdownSync')
  expect(componentSource).toContain('BypassPermissionsConsentUseCases')
  expect(compositionSource).toContain(
    "import('./bootstrap/bypassPermissionsConsent.js')",
  )
  expect(bootstrapSource).toContain(
    'tengu_bypass_permissions_mode_dialog_shown',
  )
  expect(bootstrapSource).toContain(
    'tengu_bypass_permissions_mode_dialog_accept',
  )
  expect(bootstrapSource).toContain('skipDangerousModePermissionPrompt')
  expect(bootstrapSource).toContain('requestGracefulShutdown')
})
