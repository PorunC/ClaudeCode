import { expect, test } from 'bun:test'
import { toIDEDisplayName } from '../domain/ide/identity.js'
import {
  getTerminalIdeType as compatibilityGetTerminalIdeType,
  isSupportedJetBrainsTerminal as compatibilityIsJetBrainsTerminal,
  isSupportedTerminal as compatibilityIsSupportedTerminal,
  isSupportedVSCodeTerminal as compatibilityIsVSCodeTerminal,
  toIDEDisplayName as compatibilityDisplayName,
} from '../utils/ide.js'
import {
  createIdeTerminalRuntime,
  getTerminalIdeType,
  isSupportedJetBrainsTerminal,
  isSupportedTerminal,
  isSupportedVSCodeTerminal,
} from './ideTerminal.js'

test('preserves independent static and dynamic terminal detection caches', () => {
  let staticTerminal = 'vscode'
  let dynamicTerminal = 'intellij'
  const runtime = createIdeTerminalRuntime({
    getStaticTerminal: () => staticTerminal,
    getDynamicTerminal: () => dynamicTerminal,
    getForceCodeTerminal: () => undefined,
  })

  expect(runtime.isSupportedVSCodeTerminal()).toBe(true)
  expect(runtime.isSupportedJetBrainsTerminal()).toBe(true)
  expect(runtime.isSupportedTerminal()).toBe(true)
  expect(runtime.getTerminalIdeType()).toBe('vscode')

  staticTerminal = 'unknown'
  dynamicTerminal = 'unknown'
  expect(runtime.isSupportedVSCodeTerminal()).toBe(true)
  expect(runtime.isSupportedJetBrainsTerminal()).toBe(true)
  expect(runtime.getTerminalIdeType()).toBe('unknown')
})

test('preserves forced terminal support and unsupported null behavior', () => {
  const forced = createIdeTerminalRuntime({
    getStaticTerminal: () => 'external',
    getDynamicTerminal: () => 'external',
    getForceCodeTerminal: () => '1',
  })
  const unsupported = createIdeTerminalRuntime({
    getStaticTerminal: () => 'external',
    getDynamicTerminal: () => 'external',
    getForceCodeTerminal: () => undefined,
  })

  expect(forced.isSupportedTerminal()).toBe(true)
  expect(forced.getTerminalIdeType()).toBe('external')
  expect(unsupported.isSupportedTerminal()).toBe(false)
  expect(unsupported.getTerminalIdeType()).toBeNull()
})

test('preserves compatibility facade function identities', () => {
  expect(compatibilityIsVSCodeTerminal).toBe(isSupportedVSCodeTerminal)
  expect(compatibilityIsJetBrainsTerminal).toBe(
    isSupportedJetBrainsTerminal,
  )
  expect(compatibilityIsSupportedTerminal).toBe(isSupportedTerminal)
  expect(compatibilityGetTerminalIdeType).toBe(getTerminalIdeType)
  expect(compatibilityDisplayName).toBe(toIDEDisplayName)
})

test('keeps terminal environment reads out of compatibility and consumers', async () => {
  const [compatibility, integration, onboarding] = await Promise.all([
    Bun.file(new URL('../utils/ide.ts', import.meta.url)).text(),
    Bun.file(new URL('./ideIntegration.ts', import.meta.url)).text(),
    Bun.file(new URL('./ideOnboarding.ts', import.meta.url)).text(),
  ])

  expect(compatibility).toContain('/bootstrap/ideTerminal.js')
  expect(compatibility).not.toContain('lodash-es/memoize.js')
  expect(compatibility).not.toContain('EDITOR_DISPLAY_NAMES')
  expect(integration).toContain("from './ideConnectionDiscovery.js'")
  expect(integration).not.toContain(
    "import { findAvailableIDE } from '../utils/ide.js'",
  )
  expect(integration).toContain("from './ideTerminal.js'")
  expect(onboarding).toContain("from './ideTerminal.js'")
  expect(onboarding).not.toContain("from '../utils/ide.js'")
})
