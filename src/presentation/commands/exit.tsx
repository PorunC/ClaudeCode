import sample from 'lodash-es/sample.js'
import type { ReactNode } from 'react'
import type { ExitSessionUseCase } from '../../application/session/exitSession.js'
import type { WorktreeExitUseCase } from '../../application/worktree/exitWorktree.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import { ExitFlow } from './ExitFlow.js'

const GOODBYE_MESSAGES = ['Goodbye!', 'See ya!', 'Bye!', 'Catch you later!']

export type GoodbyeMessageSampler = (
  messages: string[],
) => string | undefined

export function getRandomGoodbyeMessage(
  sampler: GoodbyeMessageSampler = sample,
): string {
  return sampler(GOODBYE_MESSAGES) ?? 'Goodbye!'
}

/** Invoke the exit use case and map interactive results to terminal UI. */
export async function runExitCommand(
  exitSession: ExitSessionUseCase,
  onDone: LocalJSXCommandOnDone,
  worktreeExit: WorktreeExitUseCase,
): Promise<ReactNode> {
  const result = await exitSession({ completeCommand: onDone })

  if (result.kind === 'worktree-exit-required') {
    return (
      <ExitFlow
        worktreeExit={worktreeExit}
        showWorktree={true}
        onExit={result.completeExit}
        onCancel={() => onDone()}
      />
    )
  }

  return null
}
