import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('remote Agent launch orchestration stays in Application and Bootstrap', () => {
  const application = readFileSync(
    new URL('../../application/agents/launchRemoteAgent.ts', import.meta.url),
    'utf8',
  )
  const bootstrap = readFileSync(
    new URL('../../bootstrap/remoteAgentLaunch.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(application).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).not.toContain('@anthropic-ai/sdk')
  expect(application).toContain('checkEligibility()')
  expect(application).toContain('registerTask({')
  expect(bootstrap).toContain('from')
  expect(bootstrap).toContain('launchRemoteAgent.js')
  expect(bootstrap).toContain('checkRemoteAgentEligibility')
  expect(bootstrap).toContain('teleportToRemote')
  expect(bootstrap).toContain('registerRemoteAgentTask')
  expect(bootstrap).toContain('"external" === \'ant\'')
  expect(implementation).toContain(
    "from '../../bootstrap/remoteAgentLaunch.js'",
  )
  expect(implementation).not.toContain('checkRemoteAgentEligibility')
  expect(implementation).not.toContain('teleportToRemote')
  expect(implementation).not.toContain('registerRemoteAgentTask')
  expect(implementation).not.toContain('getRemoteTaskSessionUrl')
})
