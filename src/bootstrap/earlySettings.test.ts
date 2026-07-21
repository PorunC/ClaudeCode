import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('early settings loading stays in Bootstrap and preserves startup timing', () => {
  const bootstrap = readFileSync(
    new URL('./earlySettings.ts', import.meta.url),
    'utf8',
  )
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')

  expect(bootstrap).toContain("eagerParseCliFlag('--settings')")
  expect(bootstrap).toContain("eagerParseCliFlag('--setting-sources')")
  expect(bootstrap).toContain("profileCheckpoint('eagerLoadSettings_start')")
  expect(bootstrap).toContain('contentHash: trimmedSettings')
  expect(bootstrap).toContain('process.exit(1)')
  expect(main).toContain('earlySettings.js')
  expect(main).not.toContain('function loadSettingsFromFlag')
  expect(main).not.toContain('function loadSettingSourcesFromFlag')
})
