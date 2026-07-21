import { expect, test } from 'bun:test'
import { devChannelConsent } from './devChannelConsent.js'
import {
  resetSessionShutdownPort,
  setSessionShutdownPort,
} from './sessionShutdown.js'

test('composes development channel decisions with the session shutdown port', () => {
  const events: string[] = []

  try {
    setSessionShutdownPort({
      requestGracefulShutdown: code => events.push(`shutdown:${code}`),
      isShuttingDown: () => false,
    })

    devChannelConsent.accept(() => events.push('accept'))
    devChannelConsent.exit()
    devChannelConsent.cancel()

    expect(events).toEqual(['accept', 'shutdown:1', 'shutdown:0'])
  } finally {
    resetSessionShutdownPort()
  }
})

test('keeps process shutdown details outside the dialog presentation', async () => {
  const [componentSource, compositionSource, bootstrapSource] =
    await Promise.all([
      Bun.file(
        new URL('../components/DevChannelsDialog.tsx', import.meta.url),
      ).text(),
      Bun.file(new URL('../interactiveHelpers.tsx', import.meta.url)).text(),
      Bun.file(new URL('./devChannelConsent.ts', import.meta.url)).text(),
    ])

  expect(componentSource).not.toContain('gracefulShutdownSync')
  expect(componentSource).toContain('DevChannelConsentUseCases')
  expect(compositionSource).toContain("import('./bootstrap/devChannelConsent.js')")
  expect(bootstrapSource).toContain('requestGracefulShutdown')
})
