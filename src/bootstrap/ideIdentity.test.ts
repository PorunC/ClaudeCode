import { expect, test } from 'bun:test'
import {
  isJetBrainsIde,
  isVSCodeIde,
  toIDEDisplayName,
} from '../domain/ide/identity.js'
import {
  isJetBrainsIde as compatibilityIsJetBrainsIde,
  isVSCodeIde as compatibilityIsVSCodeIde,
  toIDEDisplayName as compatibilityDisplayName,
} from '../utils/ide.js'

test('preserves the legacy IDE classifier identities', () => {
  expect(compatibilityIsVSCodeIde).toBe(isVSCodeIde)
  expect(compatibilityIsJetBrainsIde).toBe(isJetBrainsIde)
})

test('keeps the legacy display facade behavior over the domain catalog', () => {
  expect(compatibilityDisplayName).toBe(toIDEDisplayName)
  expect(toIDEDisplayName('cursor')).toBe('Cursor')
  expect(toIDEDisplayName('intellij')).toBe('IntelliJ IDEA')
  expect(toIDEDisplayName(null)).toBe('IDE')
  expect(toIDEDisplayName('/usr/bin/code --wait')).toBe('VS Code')
  expect(toIDEDisplayName('custom-editor')).toBe('Custom-editor')
})

test('composes onboarding classification from the domain owner', async () => {
  const source = await Bun.file(
    new URL('./ideOnboarding.ts', import.meta.url),
  ).text()

  expect(source).toContain("from '../domain/ide/identity.js'")
})
