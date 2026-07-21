import { expect, test } from 'bun:test'
import {
  shouldShowAutoConnectDialog,
  shouldShowDisableAutoConnectDialog,
} from './ideAutoConnectDialog.js'
import {
  shouldShowAutoConnectDialog as compatibilityShouldShow,
  shouldShowDisableAutoConnectDialog as compatibilityShouldShowDisable,
} from '../components/IdeAutoConnectDialog.js'

test('preserves IDE auto-connect dialog compatibility identities', () => {
  expect(compatibilityShouldShow).toBe(shouldShowAutoConnectDialog)
  expect(compatibilityShouldShowDisable).toBe(
    shouldShowDisableAutoConnectDialog,
  )
})

test('keeps terminal and config details out of the dialog UI', async () => {
  const [componentSource, commandSource, bootstrapSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../components/IdeAutoConnectDialog.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../commands/ide/ide.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL('./ideAutoConnectDialog.ts', import.meta.url),
      ).text(),
    ])

  expect(componentSource).not.toContain('getGlobalConfig')
  expect(componentSource).not.toContain('saveGlobalConfig')
  expect(componentSource).not.toContain('isSupportedTerminal')
  expect(componentSource).toContain('saveIdeAutoConnectDialogChoice')
  expect(componentSource).toContain('disableIdeAutoConnect')
  expect(commandSource).toContain('/bootstrap/ideAutoConnectDialog.js')
  expect(bootstrapSource).toContain('getGlobalConfig')
  expect(bootstrapSource).toContain('saveGlobalConfig')
  expect(bootstrapSource).toContain('isSupportedTerminal')
})
