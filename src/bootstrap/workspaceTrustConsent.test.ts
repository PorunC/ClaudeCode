import { expect, test } from 'bun:test'

test('keeps trust consent side effects out of the dialog', async () => {
  const [
    presentationSource,
    facadeSource,
    compositionSource,
    bootstrapSource,
  ] = await Promise.all([
      Bun.file(
        new URL(
          '../presentation/permissions/TrustDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL(
          '../components/TrustDialog/TrustDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('../interactiveHelpers.tsx', import.meta.url)).text(),
      Bun.file(new URL('./workspaceTrustConsent.ts', import.meta.url)).text(),
    ])

  expect(presentationSource).not.toContain(
    "from 'src/services/analytics/index.js'",
  )
  expect(presentationSource).not.toContain('setSessionTrustAccepted')
  expect(presentationSource).not.toContain('saveCurrentProjectConfig')
  expect(presentationSource).not.toContain('gracefulShutdownSync')
  expect(presentationSource).toContain('WorkspaceTrustConsentUseCases')
  expect(facadeSource).toContain(
    '../../presentation/permissions/TrustDialog.js',
  )
  expect(compositionSource).toContain(
    "import('./bootstrap/workspaceTrustConsent.js')",
  )
  expect(compositionSource).toContain(
    "import('./presentation/permissions/TrustDialog.js')",
  )
  expect(bootstrapSource).toContain('tengu_trust_dialog_shown')
  expect(bootstrapSource).toContain('tengu_trust_dialog_accept')
  expect(bootstrapSource).toContain('hasTrustDialogAccepted: true')
  expect(bootstrapSource).toContain('requestGracefulShutdown')
})
