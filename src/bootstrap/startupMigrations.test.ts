import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('startup migration composition keeps orchestration out of main', () => {
  const application = readFileSync(
    new URL('../application/startup/runMigrations.ts', import.meta.url),
    'utf8',
  )
  const bootstrap = readFileSync(
    new URL('./startupMigrations.ts', import.meta.url),
    'utf8',
  )
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')

  expect(application).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).not.toContain('@anthropic-ai/sdk')
  expect(application).toContain('runStartupMigrations')
  expect(bootstrap).toContain("feature('TRANSCRIPT_CLASSIFIER')")
  expect(bootstrap).toContain('saveGlobalConfig')
  expect(main).toContain('startupMigrations.js')
  expect(main).not.toContain('CURRENT_MIGRATION_VERSION')
  expect(main).not.toContain('migrateAutoUpdatesToSettings')
})
