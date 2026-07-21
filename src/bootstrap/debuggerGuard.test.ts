import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('debugger guard owns startup inspection checks and build gating', () => {
  const bootstrap = readFileSync(
    new URL('./debuggerGuard.ts', import.meta.url),
    'utf8',
  )
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')

  expect(bootstrap).toContain('process.execArgv')
  expect(bootstrap).toContain("'inspector'")
  expect(bootstrap).toContain('process.exit(1)')
  expect(main).toContain('debuggerGuard.js')
  expect(main).not.toContain('function isBeingDebugged')
})
