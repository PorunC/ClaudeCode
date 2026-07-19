import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { hasIdeOnboardingDialogBeenShown } from './onboardingState.js'

test('preserves the historical dialog state facade identity', async () => {
  const legacy = await import('../../components/IdeOnboardingDialog.js')

  expect(legacy.hasIdeOnboardingDialogBeenShown).toBe(
    hasIdeOnboardingDialogBeenShown,
  )
})

test('keeps IDE orchestration independent from the onboarding UI', () => {
  const source = readFileSync(
    new URL('../../utils/ide.ts', import.meta.url),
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

test('keeps onboarding persistence out of the dialog implementation', () => {
  const source = readFileSync(
    new URL('../../components/IdeOnboardingDialog.tsx', import.meta.url),
    'utf8',
  )

  expect(source).not.toContain('getGlobalConfig')
  expect(source).not.toContain('saveGlobalConfig')
  expect(source).not.toContain('envDynamic')
})
