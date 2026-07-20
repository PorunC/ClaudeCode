import { describe, expect, test } from 'bun:test'
import {
  createHookOutputProcessor,
  type HookOutputMessageRequest,
} from './processHookOutput.js'

describe('hook output application processing', () => {
  test('selects the blocking message port after Domain interpretation', () => {
    const requests: HookOutputMessageRequest[] = []
    const processOutput = createHookOutputProcessor({
      stringifyPrettyJson: value => JSON.stringify(value, null, 2),
      createMessage(request) {
        requests.push(request)
        return { id: 'blocking-message' }
      },
    })

    expect(
      processOutput({
        json: { decision: 'block', reason: 'blocked' },
        command: 'check.sh',
        hookName: 'PreToolUse:Bash',
        toolUseID: 'tool-1',
        hookEvent: 'PreToolUse',
      }),
    ).toEqual({
      permissionBehavior: 'deny',
      blockingError: {
        blockingError: 'blocked',
        command: 'check.sh',
      },
      hookPermissionDecisionReason: 'blocked',
      message: { id: 'blocking-message' },
    })
    expect(requests).toEqual([
      {
        kind: 'blocking',
        hookName: 'PreToolUse:Bash',
        toolUseID: 'tool-1',
        hookEvent: 'PreToolUse',
        blockingError: {
          blockingError: 'blocked',
          command: 'check.sh',
        },
      },
    ])
  })

  test('forwards execution metadata through the success message port', () => {
    const requests: HookOutputMessageRequest[] = []
    const processOutput = createHookOutputProcessor({
      stringifyPrettyJson: value => JSON.stringify(value, null, 2),
      createMessage(request) {
        requests.push(request)
        return 'success-message'
      },
    })

    expect(
      processOutput({
        json: { continue: false, stopReason: 'stop' },
        command: 'check.sh',
        hookName: 'Stop',
        toolUseID: 'tool-2',
        hookEvent: 'Stop',
        stdout: 'stdout',
        stderr: 'stderr',
        exitCode: 0,
        durationMs: 42,
      }),
    ).toEqual({
      preventContinuation: true,
      stopReason: 'stop',
      message: 'success-message',
    })
    expect(requests).toEqual([
      {
        kind: 'success',
        hookName: 'Stop',
        toolUseID: 'tool-2',
        hookEvent: 'Stop',
        stdout: 'stdout',
        stderr: 'stderr',
        exitCode: 0,
        command: 'check.sh',
        durationMs: 42,
      },
    ])
  })

  test('formats event mismatches before creating a message', () => {
    let messages = 0
    const json = {
      hookSpecificOutput: { hookEventName: 'PostToolUse' },
    }
    const processOutput = createHookOutputProcessor({
      stringifyPrettyJson(value) {
        expect(value).toBe(json)
        return '<pretty-json>'
      },
      createMessage() {
        messages++
        return 'must not create'
      },
    })

    expect(() =>
      processOutput({
        json,
        command: 'check.sh',
        hookName: 'PreToolUse:Bash',
        toolUseID: 'tool-3',
        hookEvent: 'PreToolUse',
        expectedHookEvent: 'PreToolUse',
      }),
    ).toThrow(
      "Hook returned incorrect event name: expected 'PreToolUse' but got 'PostToolUse'. Full stdout: <pretty-json>",
    )
    expect(messages).toBe(0)
  })
})
