import { expect, test } from 'bun:test'
import { createClearConversationSessionEnvironment } from './clearConversationSessionEnvironment.js'

test('clear session environment updates an existing Ant session id', () => {
  let userType = 'ant'
  let environmentSessionId: string | undefined = 'old-session'
  const writes: string[] = []
  const environment = createClearConversationSessionEnvironment({
    isInternalUser: () => userType === 'ant',
    getEnvironmentSessionId: () => environmentSessionId,
    getCurrentSessionId: () => 'new-session',
    setEnvironmentSessionId: sessionId => {
      writes.push(sessionId)
      environmentSessionId = sessionId
    },
  })

  environment.syncSessionId()

  expect(writes).toEqual(['new-session'])
  expect(environmentSessionId).toBe('new-session')
})

test('clear session environment preserves the external and missing-id no-op paths', () => {
  let userType = 'external'
  let environmentSessionId: string | undefined = 'old-session'
  const writes: string[] = []
  const environment = createClearConversationSessionEnvironment({
    isInternalUser: () => userType === 'ant',
    getEnvironmentSessionId: () => environmentSessionId,
    getCurrentSessionId: () => 'new-session',
    setEnvironmentSessionId: sessionId => writes.push(sessionId),
  })

  environment.syncSessionId()
  userType = 'ant'
  environmentSessionId = undefined
  environment.syncSessionId()

  expect(writes).toEqual([])
})

test('clear command delegates session environment access to Bootstrap', async () => {
  const source = await Bun.file(
    new URL('../commands/clear/conversation.ts', import.meta.url),
  ).text()
  expect(source).not.toContain('process.env.CLAUDE_CODE_SESSION_ID')
  expect(source).not.toContain("process.env.USER_TYPE === 'ant'")
  expect(source).toContain('clearConversationSessionEnvironment')
})
