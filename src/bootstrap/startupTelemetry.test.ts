import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('startup telemetry composition stays out of the CLI action module', () => {
  const bootstrap = readFileSync(
    new URL('./startupTelemetry.ts', import.meta.url),
    'utf8',
  )
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')

  expect(bootstrap).toContain('logManagedSettings')
  expect(bootstrap).toContain('logSessionTelemetry')
  expect(bootstrap).toContain('logStartupTelemetry')
  expect(bootstrap).toContain('tengu_startup_telemetry')
  expect(bootstrap).toContain('loadAllPluginsCacheOnly')
  expect(main).toContain('startupTelemetry.js')
  expect(main).not.toContain('function logManagedSettings')
  expect(main).not.toContain('function logSessionTelemetry')
  expect(main).not.toContain('function logStartupTelemetry')
})
