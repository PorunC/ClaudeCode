import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'
import { remoteSetupRuntime } from './remoteSetup.js'

test('remote setup bootstrap composes application ports with infrastructure adapters', async () => {
  const [bootstrap, command, facade] = await Promise.all([
    readFile(new URL('./remoteSetup.ts', import.meta.url), 'utf8'),
    readFile(new URL('../commands/remote-setup/remote-setup.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../commands/remote-setup/api.ts', import.meta.url), 'utf8'),
  ])

  expect(typeof remoteSetupRuntime.isSignedIn).toBe('function')
  expect(typeof remoteSetupRuntime.importGithubToken).toBe('function')
  expect(bootstrap).toContain('infrastructure/remoteSetup')
  expect(command).not.toContain("from 'execa'")
  expect(command).not.toContain("from '../../utils/browser.js'")
  expect(command).toContain('remoteSetupRuntime')
  expect(facade).toContain('Compatibility facade')
})
