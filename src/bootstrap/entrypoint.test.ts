import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('entrypoint composition binds runtime state outside Application', () => {
  const application = readFileSync(
    new URL('../application/startup/resolveEntrypoint.ts', import.meta.url),
    'utf8',
  )
  const bootstrap = readFileSync(
    new URL('./entrypoint.ts', import.meta.url),
    'utf8',
  )
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')

  expect(application).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).toContain('resolveEntrypoint')
  expect(bootstrap).toContain('process.env.CLAUDE_CODE_ENTRYPOINT')
  expect(bootstrap).toContain('process.argv.slice(2)')
  expect(main).toContain('entrypoint.js')
  expect(main).not.toContain('function initializeEntrypoint')
})
