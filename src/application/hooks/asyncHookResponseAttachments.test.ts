import { describe, expect, test } from 'bun:test'
import type { AsyncHookResponse } from './asyncHookResponseAttachments.js'
import { getAsyncHookResponseAttachments } from './asyncHookResponseAttachments.js'

const response: AsyncHookResponse = {
  processId: 'process-1',
  response: { continue: true },
  hookName: 'Check',
  hookEvent: 'PostToolUse',
  toolName: 'Bash',
  pluginId: 'plugin-1',
  stdout: 'ok',
  stderr: '',
  exitCode: 0,
}

describe('async hook response attachment application flow', () => {
  test('returns without removal when the registry has no responses', async () => {
    let removed = false
    const result = await getAsyncHookResponseAttachments({
      checkForAsyncHookResponses: async () => [],
      removeDeliveredAsyncHooks: () => {
        removed = true
      },
      logDebug: () => {},
      stringify: value => JSON.stringify(value),
    })

    expect(result).toEqual([])
    expect(removed).toBe(false)
  })

  test('projects responses and removes them after all attachments are built', async () => {
    const events: string[] = []
    let removedIds: string[] = []
    const result = await getAsyncHookResponseAttachments({
      checkForAsyncHookResponses: async () => [response],
      removeDeliveredAsyncHooks: ids => {
        events.push('remove')
        removedIds = ids
      },
      logDebug: message => events.push(message),
      stringify: value => JSON.stringify(value),
    })

    expect(result).toEqual([
      {
        type: 'async_hook_response',
        processId: 'process-1',
        hookName: 'Check',
        hookEvent: 'PostToolUse',
        toolName: 'Bash',
        response: { continue: true },
        stdout: 'ok',
        stderr: '',
        exitCode: 0,
      },
    ])
    expect(removedIds).toEqual(['process-1'])
    expect(events.indexOf('remove')).toBeGreaterThan(0)
    expect(events[events.indexOf('remove') - 1]).toContain(
      'Creating attachment for process-1',
    )
  })
})
