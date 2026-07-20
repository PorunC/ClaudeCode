import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import type {
  CompleteSessionExit,
  ExitSessionInput,
  ExitSessionUseCase,
} from '../../application/session/exitSession.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import { ExitFlow } from './ExitFlow.js'
import { getRandomGoodbyeMessage, runExitCommand } from './exit.js'

type ExitFlowElementProps = {
  showWorktree: boolean
  onExit: CompleteSessionExit
  onCancel?: () => void
}

describe('exit command presentation', () => {
  test('preserves the established goodbye choices and fallback', () => {
    expect(
      getRandomGoodbyeMessage(messages => {
        expect(messages).toEqual([
          'Goodbye!',
          'See ya!',
          'Bye!',
          'Catch you later!',
        ])
        return 'See ya!'
      }),
    ).toBe('See ya!')
    expect(getRandomGoodbyeMessage(() => undefined)).toBe('Goodbye!')
  })

  test('passes command completion to the application use case', async () => {
    const onDone: LocalJSXCommandOnDone = () => {}
    let received: ExitSessionInput | undefined
    const exitSession: ExitSessionUseCase = async input => {
      received = input
      return { kind: 'completed' }
    }

    await expect(runExitCommand(exitSession, onDone)).resolves.toBeNull()
    expect(received?.completeCommand).toBe(onDone)
  })

  test('maps worktree confirmation to ExitFlow without owning completion', async () => {
    const events: string[] = []
    const completeExit: CompleteSessionExit = async message => {
      events.push(`exit:${message}`)
    }
    const exitSession: ExitSessionUseCase = async () => ({
      kind: 'worktree-exit-required',
      completeExit,
    })
    const onDone: LocalJSXCommandOnDone = message => {
      events.push(`done:${message}`)
    }

    const result = await runExitCommand(exitSession, onDone)

    expect(isValidElement<ExitFlowElementProps>(result)).toBe(true)
    if (!isValidElement<ExitFlowElementProps>(result)) {
      throw new Error('expected ExitFlow presentation')
    }
    expect(result.type).toBe(ExitFlow)
    expect(result.props).toMatchObject({
      showWorktree: true,
      onExit: completeExit,
    })
    expect(events).toEqual([])

    result.props.onCancel?.()
    expect(events).toEqual(['done:undefined'])
  })
})
