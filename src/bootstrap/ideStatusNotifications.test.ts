import { expect, test } from 'bun:test'
import { ideStatusNotificationUseCases } from './ideStatusNotifications.js'

test('composes every IDE status notification operation', () => {
  expect(ideStatusNotificationUseCases).toMatchObject({
    getHintAction: expect.any(Function),
    getDisconnectedAction: expect.any(Function),
    getJetBrainsAction: expect.any(Function),
    getInstallErrorAction: expect.any(Function),
    findHintIdeName: expect.any(Function),
    recordHintShown: expect.any(Function),
  })
})

test('keeps runtime reads and persistence out of the notification Hook', async () => {
  const [hookSource, bootstrapSource] = await Promise.all([
    Bun.file(
      new URL(
        '../hooks/notifs/useIDEStatusIndicator.tsx',
        import.meta.url,
      ),
    ).text(),
    Bun.file(
      new URL('./ideStatusNotifications.ts', import.meta.url),
    ).text(),
  ])

  expect(hookSource).not.toContain('getGlobalConfig')
  expect(hookSource).not.toContain('saveGlobalConfig')
  expect(hookSource).not.toContain('detectIDEs')
  expect(hookSource).not.toContain('isSupportedTerminal')
  expect(hookSource).not.toContain('getIsRemoteMode')
  expect(hookSource).toContain('ideStatusNotificationUseCases')
  expect(hookSource).toContain(
    'deriveIdeStatusNotificationVisibility',
  )
  expect(hookSource).toContain('setTimeout(_temp2, 3000')
  expect(hookSource).toContain('ide-status-hint')
  expect(hookSource).toContain('ide-status-disconnected')
  expect(hookSource).toContain('ide-status-install-error')

  expect(bootstrapSource).toContain('getGlobalConfig')
  expect(bootstrapSource).toContain('saveGlobalConfig')
  expect(bootstrapSource).toContain('detectIDEs')
  expect(bootstrapSource).toContain('isSupportedTerminal')
  expect(bootstrapSource).toContain('getIsRemoteMode')
})
