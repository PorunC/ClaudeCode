import { expect, test } from 'bun:test'
import {
  isCursorInstalled,
  isIDEExtensionInstalled,
  isVSCodeInstalled,
  isWindsurfInstalled,
  maybeInstallIDEExtension,
} from '../infrastructure/ide/extensionInstallation.js'
import {
  isCursorInstalled as compatibilityIsCursorInstalled,
  isIDEExtensionInstalled as compatibilityIsIDEExtensionInstalled,
  isVSCodeInstalled as compatibilityIsVSCodeInstalled,
  isWindsurfInstalled as compatibilityIsWindsurfInstalled,
  maybeInstallIDEExtension as compatibilityMaybeInstall,
} from '../utils/ide.js'

test('preserves IDE extension installation compatibility identities', () => {
  expect(compatibilityMaybeInstall).toBe(maybeInstallIDEExtension)
  expect(compatibilityIsIDEExtensionInstalled).toBe(isIDEExtensionInstalled)
  expect(compatibilityIsCursorInstalled).toBe(isCursorInstalled)
  expect(compatibilityIsWindsurfInstalled).toBe(isWindsurfInstalled)
  expect(compatibilityIsVSCodeInstalled).toBe(isVSCodeInstalled)
})

test('keeps extension process, filesystem, and network details in infrastructure', async () => {
  const [compatibility, infrastructure, bootstrap] = await Promise.all([
    Bun.file(new URL('../utils/ide.ts', import.meta.url)).text(),
    Bun.file(
      new URL(
        '../infrastructure/ide/extensionInstallation.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./ideIntegration.ts', import.meta.url)).text(),
  ])

  expect(compatibility).toContain(
    '/infrastructure/ide/extensionInstallation.js',
  )
  expect(compatibility).not.toContain('const EXTENSION_ID')
  expect(compatibility).not.toContain('function installIDEExtension')
  expect(compatibility).not.toContain('function installFromArtifactory')
  expect(infrastructure).toContain('anthropic.claude-code')
  expect(infrastructure).toContain('installFromArtifactory')
  expect(bootstrap).toContain('/infrastructure/ide/extensionInstallation.js')
})
