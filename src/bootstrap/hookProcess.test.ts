import { expect, test } from 'bun:test'
import { launchHookProcess } from './hookProcess.js'

test('hook process composition preserves its boundary and call site', async () => {
  expect(launchHookProcess.length).toBe(1)

  const [applicationSource, infrastructureSource, bootstrapSource, hooksSource] =
    await Promise.all([
      Bun.file(
        new URL('../application/hooks/launchHookProcess.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../infrastructure/hooks/spawnHookProcess.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookProcess.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('process.cwd')
  expect(applicationSource).not.toContain('process.execPath')
  expect(applicationSource).not.toContain("from 'process'")
  expect(applicationSource).not.toContain('Bun.')
  expect(infrastructureSource).toContain("from 'child_process'")
  expect(infrastructureSource).toContain('/application/hooks/launchHookProcess.js')
  expect(infrastructureSource).not.toContain('/bootstrap/')
  expect(bootstrapSource).toContain('/application/hooks/launchHookProcess.js')
  expect(bootstrapSource).toContain('/infrastructure/hooks/spawnHookProcess.js')
  expect(hooksSource).toContain("from '../bootstrap/hookProcess.js'")
  expect(hooksSource).not.toContain("from 'child_process'")
  expect(hooksSource).not.toContain('findGitBashPath')
  expect(hooksSource).not.toContain('getCachedPowerShellPath')
  expect(hooksSource).not.toContain('buildPowerShellArgs')
  expect(hooksSource.match(/launchHookProcess\(/g)).toHaveLength(1)
})
