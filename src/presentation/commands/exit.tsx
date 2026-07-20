import type { ReactNode } from 'react'
import type { ExitSessionUseCase } from '../../application/session/exitSession.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import { ExitFlow } from './ExitFlow.js'

/** Invoke the exit use case and map interactive results to terminal UI. */
export async function runExitCommand(
  exitSession: ExitSessionUseCase,
  onDone: LocalJSXCommandOnDone,
): Promise<ReactNode> {
  const result = await exitSession({ completeCommand: onDone })

  if (result.kind === 'worktree-exit-required') {
    return (
      <ExitFlow
        showWorktree={true}
        onExit={result.completeExit}
        onCancel={() => onDone()}
      />
    )
  }

  return null
}
