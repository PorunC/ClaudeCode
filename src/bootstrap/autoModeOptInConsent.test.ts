import { expect, test } from 'bun:test'

test('keeps auto-mode consent side effects out of presentation', async () => {
  const [
    componentSource,
    promptInputSource,
    compositionSource,
    bootstrapSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../components/AutoModeOptInDialog.tsx', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../components/PromptInput/PromptInput.tsx', import.meta.url),
    ).text(),
    Bun.file(new URL('../interactiveHelpers.tsx', import.meta.url)).text(),
    Bun.file(new URL('./autoModeOptInConsent.ts', import.meta.url)).text(),
  ])

  expect(componentSource).not.toContain("from 'src/services/analytics/index.js'")
  expect(componentSource).not.toContain('updateSettingsForSource')
  expect(componentSource).toContain('AutoModeOptInConsentUseCases')
  expect(promptInputSource).toContain('autoModeOptInConsent.recordDeclined()')
  expect(promptInputSource).not.toContain(
    "logEvent('tengu_auto_mode_opt_in_dialog_decline'",
  )
  expect(compositionSource).toContain(
    "import('./bootstrap/autoModeOptInConsent.js')",
  )
  expect(bootstrapSource).toContain('skipAutoPermissionPrompt')
  expect(bootstrapSource).toContain("defaultMode: 'auto'")
  expect(bootstrapSource).toContain('requestGracefulShutdown(1)')
})
