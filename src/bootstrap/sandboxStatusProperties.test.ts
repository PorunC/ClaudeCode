import { expect, test } from 'bun:test'
import { buildSandboxProperties as legacyBuildSandboxProperties } from '../utils/status.js'
import { buildSandboxProperties } from './sandboxStatusProperties.js'

test('preserves the legacy sandbox property facade', async () => {
  expect(legacyBuildSandboxProperties).toBe(buildSandboxProperties)
  expect(buildSandboxProperties()).toEqual([])

  const [bootstrapSource, utilitySource] = await Promise.all([
    Bun.file(new URL('./sandboxStatusProperties.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/status.tsx', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain('loadSettingsSandboxStatus()')
  expect(bootstrapSource).toContain('formatSandboxStatusProperties')
  expect(utilitySource).toContain(
    "from '../bootstrap/sandboxStatusProperties.js'",
  )
  expect(utilitySource).not.toContain('SandboxManager')
  expect(utilitySource).not.toContain('"external" !== \'ant\'')
})
