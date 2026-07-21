import { expect, test } from 'bun:test'
import {
  initializeIdeIntegration,
  shouldAutoConnectIde,
} from './ideIntegration.js'
import { initializeIdeIntegration as compatibilityInitialize } from '../utils/ide.js'

test('preserves the established initializer function contract', () => {
  expect(compatibilityInitialize).toBe(initializeIdeIntegration)
  expect(initializeIdeIntegration.name).toBe('initializeIdeIntegration')
  expect(initializeIdeIntegration.length).toBe(4)
  expect(initializeIdeIntegration.constructor.name).toBe('AsyncFunction')
  expect(compatibilityInitialize.name).toBe('initializeIdeIntegration')
  expect(compatibilityInitialize.length).toBe(4)
  expect(compatibilityInitialize.constructor.name).toBe('AsyncFunction')
})

test('composes integration runtime and keeps the hook free of runtime reads', async () => {
  const [bootstrap, compatibility, hook] = await Promise.all([
    Bun.file(new URL('./ideIntegration.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/ide.ts', import.meta.url)).text(),
    Bun.file(new URL('../hooks/useIDEIntegration.tsx', import.meta.url)).text(),
  ])

  expect(bootstrap).toContain('/application/ide/initializeIdeIntegration.js')
  expect(bootstrap).toContain('/application/ide/autoConnectIde.js')
  expect(bootstrap).toContain('/infrastructure/ide/extensionInstallation.js')
  expect(bootstrap).toContain('/infrastructure/ide/integrationSettings.js')
  expect(bootstrap).toContain('/infrastructure/ide/onboardingState.js')
  expect(bootstrap).toContain("from './ideTerminal.js'")
  expect(compatibility).toContain('/bootstrap/ideIntegration.js')
  expect(compatibility).not.toContain(
    'createInitializeIdeIntegrationUseCase',
  )
  expect(compatibility).not.toContain(
    '/infrastructure/ide/integrationSettings.js',
  )
  expect(compatibility).not.toContain(
    '/infrastructure/ide/onboardingState.js',
  )
  expect(compatibility).not.toContain(
    'process.env.CLAUDE_CODE_IDE_SKIP_AUTO_INSTALL',
  )

  expect(hook).toContain("from '../bootstrap/ideIntegration.js'")
  expect(hook).not.toContain("from '../utils/config.js'")
  expect(hook).not.toContain("from '../utils/envUtils.js'")
  expect(hook).not.toContain("from '../utils/ide.js'")
  expect(hook).not.toContain('process.env')
  expect(hook).not.toContain('isSupportedTerminal')
})

test('keeps the production auto-connect policy callable from bootstrap', () => {
  expect(typeof shouldAutoConnectIde).toBe('function')
  expect(shouldAutoConnectIde.length).toBe(1)
})
