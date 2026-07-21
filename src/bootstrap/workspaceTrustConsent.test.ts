import { expect, test } from 'bun:test'

test('keeps trust consent side effects out of the dialog', async () => {
  const [componentSource, compositionSource, bootstrapSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../components/TrustDialog/TrustDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('../interactiveHelpers.tsx', import.meta.url)).text(),
      Bun.file(new URL('./workspaceTrustConsent.ts', import.meta.url)).text(),
    ])

  expect(componentSource).not.toContain("from 'src/services/analytics/index.js'")
  expect(componentSource).not.toContain('setSessionTrustAccepted')
  expect(componentSource).not.toContain('saveCurrentProjectConfig')
  expect(componentSource).not.toContain('gracefulShutdownSync')
  expect(componentSource).toContain('WorkspaceTrustConsentUseCases')
  expect(compositionSource).toContain(
    "import('./bootstrap/workspaceTrustConsent.js')",
  )
  expect(bootstrapSource).toContain('tengu_trust_dialog_shown')
  expect(bootstrapSource).toContain('tengu_trust_dialog_accept')
  expect(bootstrapSource).toContain('hasTrustDialogAccepted: true')
  expect(bootstrapSource).toContain('requestGracefulShutdown')
})
