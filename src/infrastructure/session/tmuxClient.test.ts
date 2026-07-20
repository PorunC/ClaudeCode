import { describe, expect, test } from 'bun:test'
import {
  detachTmuxClient,
  type TmuxClientSystem,
} from './tmuxClient.js'

describe('tmux client infrastructure', () => {
  test('detaches synchronously with ignored process streams', () => {
    const calls: Array<{
      command: string
      args: string[]
      options: { stdio: 'ignore' }
    }> = []
    const system: TmuxClientSystem = {
      spawnSync(command, args, options) {
        calls.push({ command, args, options })
        return { status: 0 }
      },
    }

    expect(detachTmuxClient(system)).toBeUndefined()
    expect(calls).toEqual([
      {
        command: 'tmux',
        args: ['detach-client'],
        options: { stdio: 'ignore' },
      },
    ])
  })

  test('preserves synchronous spawn failures', () => {
    const failure = new Error('tmux spawn failed')
    const system: TmuxClientSystem = {
      spawnSync() {
        throw failure
      },
    }

    expect(() => detachTmuxClient(system)).toThrow(failure)
  })
})
