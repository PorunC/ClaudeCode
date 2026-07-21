import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  hasIdeOnboardingDialogBeenShown as infrastructureHasBeenShown,
  markIdeOnboardingDialogAsShown as infrastructureMarkAsShown,
} from '../infrastructure/ide/onboardingState.js'
import {
  hasIdeOnboardingDialogBeenShown,
  ideOnboardingDialogRuntime,
  markIdeOnboardingDialogAsShown,
} from './ideOnboarding.js'
import { env } from '../utils/env.js'
import {
  isJetBrainsIde,
  toIDEDisplayName,
} from '../domain/ide/identity.js'
import { getTerminalIdeType } from './ideTerminal.js'

test('preserves the historical dialog state identities through composition', async () => {
  const legacy = await import('../components/IdeOnboardingDialog.js')

  expect(hasIdeOnboardingDialogBeenShown).toBe(infrastructureHasBeenShown)
  expect(markIdeOnboardingDialogAsShown).toBe(infrastructureMarkAsShown)
  expect(legacy.hasIdeOnboardingDialogBeenShown).toBe(infrastructureHasBeenShown)
})

test('keeps IDE orchestration independent from the onboarding UI', () => {
  const source = readFileSync(
    new URL('../utils/ide.ts', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.path === 'src/components/IdeOnboardingDialog.js' ||
        imported.path === '../components/IdeOnboardingDialog.js',
    ),
  ).toBe(false)
})

test('binds the established IDE runtime behavior', () => {
  expect(ideOnboardingDialogRuntime.getTerminalIdeType).toBe(
    getTerminalIdeType,
  )
  expect(ideOnboardingDialogRuntime.toIDEDisplayName).toBe(toIDEDisplayName)
  expect(ideOnboardingDialogRuntime.getPlatform()).toBe(env.platform)
  expect(ideOnboardingDialogRuntime.isJetBrainsIde('intellij')).toBe(
    isJetBrainsIde('intellij'),
  )
  expect(ideOnboardingDialogRuntime.isJetBrainsIde(null)).toBe(
    isJetBrainsIde(null),
  )
})

test('keeps the legacy component limited to bootstrap and presentation composition', () => {
  const source = readFileSync(
    new URL('../components/IdeOnboardingDialog.tsx', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)
  const localImports = imports
    .map(imported => imported.path)
    .filter(path => path.startsWith('../') || path.startsWith('src/'))

  expect(new Set(localImports)).toEqual(
    new Set([
      '../bootstrap/ideOnboarding.js',
      '../presentation/ide/IdeOnboardingDialog.js',
    ]),
  )
  expect(source).not.toContain('/infrastructure/')
  expect(source).not.toContain('/utils/env')
  expect(source).not.toContain('/utils/ide')
})

test('keeps runtime discovery out of the presentation dialog', () => {
  const source = readFileSync(
    new URL('../presentation/ide/IdeOnboardingDialog.tsx', import.meta.url),
    'utf8',
  )
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.path.includes('/utils/env') ||
        imported.path.includes('/utils/ide'),
    ),
  ).toBe(false)
})

test('routes REPL onboarding persistence through bootstrap', () => {
  const source = readFileSync(
    new URL('../screens/REPL.tsx', import.meta.url),
    'utf8',
  )

  expect(source).toContain("from '../bootstrap/ideOnboarding.js'")
  expect(source).not.toContain("from '../infrastructure/ide/onboardingState.js'")
})
