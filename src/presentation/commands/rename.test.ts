import { describe, expect, test } from 'bun:test'
import type {
  RenameSessionInput,
  RenameSessionUseCase,
} from '../../application/session/renameSession.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import type { Message } from '../../types/message.js'
import { runRenameCommand } from './rename.js'

function createContext(events: string[]) {
  return {
    messages: [] as Message[],
    signal: new AbortController().signal,
    getBridgeSessionId: () => 'bridge-1',
    setDisplayedName: (name: string) => events.push(`display:${name}`),
  }
}

function createOnDone(events: string[]): LocalJSXCommandOnDone {
  return (message, options) => {
    events.push(`done:${message}:${options?.display}`)
  }
}

describe('rename command presentation', () => {
  test('preserves the teammate rejection output', async () => {
    const events: string[] = []
    const useCase: RenameSessionUseCase = async () => ({
      kind: 'forbidden-for-teammate',
    })

    await expect(
      runRenameCommand(useCase, createOnDone(events), createContext(events), ''),
    ).resolves.toBeNull()
    expect(events).toEqual([
      'done:Cannot rename: This session is a swarm teammate. Teammate names are set by the team leader.:system',
    ])
  })

  test('treats a missing argument as auto-name and preserves its failure output', async () => {
    const events: string[] = []
    const useCase: RenameSessionUseCase = async () => ({
      kind: 'name-unavailable',
    })

    await runRenameCommand(
      useCase,
      createOnDone(events),
      createContext(events),
      undefined,
    )
    expect(events).toEqual([
      'done:Could not generate a name: no conversation context yet. Usage: /rename <name>:system',
    ])
  })

  test('normalizes arguments and updates display state before success output', async () => {
    const events: string[] = []
    let received: RenameSessionInput | undefined
    const useCase: RenameSessionUseCase = async input => {
      received = input
      return { kind: 'renamed', name: 'chosen-name' }
    }
    const context = createContext(events)

    await runRenameCommand(
      useCase,
      createOnDone(events),
      context,
      '  chosen-name  ',
    )

    expect(received?.requestedName).toBe('chosen-name')
    expect(received?.messages).toBe(context.messages)
    expect(received?.signal).toBe(context.signal)
    expect(received?.getBridgeSessionId()).toBe('bridge-1')
    expect(events).toEqual([
      'display:chosen-name',
      'done:Session renamed to: chosen-name:system',
    ])
  })
})
