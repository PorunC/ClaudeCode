import { sessionTagUseCase } from '../../bootstrap/sessionTagCommand.js'
import { runTagCommand } from '../../presentation/commands/tag.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import type * as React from 'react'

/** Compatibility composition point for the lazy-loaded tag command. */
export async function call(
  onDone: LocalJSXCommandOnDone,
  _context: unknown,
  args?: string,
): Promise<React.ReactNode> {
  return runTagCommand(sessionTagUseCase, onDone, args)
}
