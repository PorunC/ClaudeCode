import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent Tool input schema keeps presentation pure and gates in Bootstrap', () => {
  const presentation = readFileSync(
    new URL(
      '../../presentation/agents/agentToolInputSchema.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const bootstrap = readFileSync(
    new URL('../../bootstrap/agentToolInputSchema.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(presentation).not.toMatch(/\bBun\./)
  expect(presentation).not.toMatch(/\bprocess\./)
  expect(presentation).not.toMatch(/\bfetch\s*\(/)
  expect(presentation).not.toMatch(/\brequire\s*\(/)
  expect(presentation).not.toContain('bun:bundle')
  expect(presentation).not.toContain('/tools/')
  expect(bootstrap).toContain("feature('KAIROS')")
  expect(bootstrap).toContain('CLAUDE_CODE_DISABLE_BACKGROUND_TASKS')
  expect(bootstrap).toContain('isForkSubagentEnabled')
  expect(bootstrap).toContain('"external" === \'ant\'')
  expect(implementation).toContain(
    "from '../../bootstrap/agentToolInputSchema.js'",
  )
  expect(implementation).not.toContain('const baseInputSchema =')
  expect(implementation).not.toContain('const fullInputSchema =')
  expect(implementation).not.toContain('permissionModeSchema')
  expect(implementation).not.toContain(
    'process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS',
  )
})
