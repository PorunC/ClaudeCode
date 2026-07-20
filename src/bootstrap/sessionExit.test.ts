import { describe, expect, test } from 'bun:test'
import type { LocalJSXCommandOnDone } from '../types/command.js'
import { createExitCommandCall } from './sessionExit.js'

describe('session exit Bootstrap composition', () => {
  test('reads the gate per invocation and binds every runtime port', async () => {
    const events: string[] = []
    let backgroundSessionsEnabled = true
    const call = createExitCommandCall({
      isBackgroundSessionsEnabled: () => {
        events.push('gate')
        return backgroundSessionsEnabled
      },
      isBackgroundSession: () => {
        events.push('background')
        return true
      },
      isWorktreeSessionActive: () => {
        events.push('worktree')
        return false
      },
      detachBackgroundClient: () => events.push('detach'),
      getGoodbyeMessage: () => {
        events.push('goodbye')
        return 'Goodbye!'
      },
      shutdown: async (exitCode, reason) => {
        events.push(`shutdown:${exitCode}:${reason}`)
      },
    })
    const onDone: LocalJSXCommandOnDone = message => {
      events.push(`done:${message}`)
    }

    await call(onDone, {} as never, '')
    backgroundSessionsEnabled = false
    await call(onDone, {} as never, '')

    expect(events).toEqual([
      'gate',
      'background',
      'done:undefined',
      'detach',
      'gate',
      'worktree',
      'goodbye',
      'done:Goodbye!',
      'shutdown:0:prompt_input_exit',
    ])
  })
})
