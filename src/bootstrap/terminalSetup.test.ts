import { expect, test } from 'bun:test'
import * as compatibility from '../commands/terminalSetup/terminalSetup.js'
import * as bootstrap from './terminalSetup.js'

test('keeps the terminal setup import path as a bootstrap-backed compatibility facade', async () => {
  expect(compatibility.setupTerminal).toBe(bootstrap.setupTerminal)
  expect(compatibility.shouldOfferTerminalSetup).toBe(
    bootstrap.shouldOfferTerminalSetup,
  )
  expect(compatibility.getNativeCSIuTerminalDisplayName).toBe(
    bootstrap.getNativeCSIuTerminalDisplayName,
  )

  const [facadeSource, presentationSource, applicationSource] =
    await Promise.all([
      Bun.file(new URL('../commands/terminalSetup/terminalSetup.tsx', import.meta.url)).text(),
      Bun.file(new URL('../presentation/commands/terminalSetup.ts', import.meta.url)).text(),
      Bun.file(new URL('../application/terminalSetup/setupTerminal.ts', import.meta.url)).text(),
    ])
  expect(facadeSource).not.toContain('fs/promises')
  expect(facadeSource).toContain('../../bootstrap/terminalSetup.js')
  expect(presentationSource).not.toContain('fs/promises')
  expect(presentationSource).not.toContain('execFileNoThrow')
  expect(applicationSource).not.toContain('fs/promises')
  expect(applicationSource).not.toContain('process.')
})
