import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { isMainSessionTask } from './mainSession.js'

test('classifies only local main-session task identities', () => {
  expect(isMainSessionTask(null)).toBe(false)
  expect(isMainSessionTask({})).toBe(false)
  expect(
    isMainSessionTask({ type: 'local_bash', agentType: 'main-session' }),
  ).toBe(false)
  expect(
    isMainSessionTask({ type: 'local_agent', agentType: 'worker' }),
  ).toBe(false)
  expect(
    isMainSessionTask({
      type: 'local_agent',
      agentType: 'main-session',
      status: 'running',
    }),
  ).toBe(true)
})

test('preserves the historical facade and routes consumers to Domain', async () => {
  const legacy = await import('../../tasks/LocalMainSessionTask.js')
  const shellTaskSource = readFileSync(
    new URL('../../tasks/LocalShellTask/LocalShellTask.tsx', import.meta.url),
    'utf8',
  )
  const sendMessageSource = readFileSync(
    new URL(
      '../../tools/SendMessageTool/SendMessageToolCore.ts',
      import.meta.url,
    ),
    'utf8',
  )

  expect(legacy.isMainSessionTask).toBe(isMainSessionTask)
  for (const source of [shellTaskSource, sendMessageSource]) {
    expect(source).toContain('/domain/tasks/mainSession.js')
    expect(source).not.toContain('/tasks/LocalMainSessionTask.js')
  }
})
