import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { ITermBackend } from './ITermBackend.js'
import { TmuxBackend } from './TmuxBackend.js'
import * as registration from './backendRegistration.js'
import * as registry from './registry.js'

test('backend modules preserve direct-import self-registration', () => {
  expect(registration.createTmuxBackend()).toBeInstanceOf(TmuxBackend)
  expect(registration.createITermBackend()).toBeInstanceOf(ITermBackend)
})

test('registry preserves registration exports and lazy construction', async () => {
  expect(registry.registerTmuxBackend).toBe(registration.registerTmuxBackend)
  expect(registry.registerITermBackend).toBe(registration.registerITermBackend)

  await registry.ensureBackendsRegistered()

  expect(registry.getBackendByType('tmux')).toBeInstanceOf(TmuxBackend)
  expect(registry.getBackendByType('iterm2')).toBeInstanceOf(ITermBackend)
})

test('backend implementations do not import the selection registry', () => {
  for (const filename of ['TmuxBackend.ts', 'ITermBackend.ts']) {
    const source = readFileSync(new URL(filename, import.meta.url), 'utf8')
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(source)

    expect(
      imports.some(imported => imported.path === './registry.js'),
    ).toBe(false)
    expect(
      imports.some(imported => imported.path === './backendRegistration.js'),
    ).toBe(true)
  }

  const registrySource = readFileSync(
    new URL('./registry.ts', import.meta.url),
    'utf8',
  )
  const registryImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
    registrySource,
  )
  expect(
    registryImports.some(
      imported =>
        imported.kind === 'dynamic-import' &&
        imported.path === './TmuxBackend.js',
    ),
  ).toBe(true)
  expect(
    registryImports.some(
      imported =>
        imported.kind === 'dynamic-import' &&
        imported.path === './ITermBackend.js',
    ),
  ).toBe(true)
})
