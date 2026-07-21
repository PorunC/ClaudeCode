import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('command loader composition stays in Bootstrap and remains lazy', () => {
  const bootstrap = readFileSync(
    new URL('./commandLoaders.ts', import.meta.url),
    'utf8',
  )
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')

  expect(bootstrap).toContain('configureCommandLoaders')
  expect(bootstrap).toContain("import('../commands/agents/agents.js')")
  expect(bootstrap).toContain("import('../commands/extra-usage/extra-usage.js')")
  expect(bootstrap).toContain("import('./sessionExit.js')")
  expect(bootstrap).toContain('renderLogin: props => React.createElement')
  expect(main).toContain('commandLoaders.js')
  expect(main).toContain('configureCommandLoaders(getTools)')
  expect(main).not.toContain('configureAgentsCommandLoader(')
  expect(main).not.toContain('configureExtraUsageCommandLoader(')
})
