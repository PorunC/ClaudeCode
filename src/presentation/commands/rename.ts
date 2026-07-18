import type { RenameSessionUseCase } from '../../application/session/renameSession.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import type { Message } from '../../types/message.js'

export type RenameCommandContext = {
  messages: Message[]
  signal: AbortSignal
  getBridgeSessionId(): string | undefined
  setDisplayedName(name: string): void
}

/** Parse `/rename`, invoke the use case, and map its result to CLI output. */
export async function runRenameCommand(
  renameSession: RenameSessionUseCase,
  onDone: LocalJSXCommandOnDone,
  context: RenameCommandContext,
  args: string | undefined,
): Promise<null> {
  const result = await renameSession({
    requestedName: args?.trim() ?? '',
    messages: context.messages,
    signal: context.signal,
    getBridgeSessionId: context.getBridgeSessionId,
  })

  switch (result.kind) {
    case 'forbidden-for-teammate':
      onDone(
        'Cannot rename: This session is a swarm teammate. Teammate names are set by the team leader.',
        { display: 'system' },
      )
      return null
    case 'name-unavailable':
      onDone(
        'Could not generate a name: no conversation context yet. Usage: /rename <name>',
        { display: 'system' },
      )
      return null
    case 'renamed':
      context.setDisplayedName(result.name)
      onDone(`Session renamed to: ${result.name}`, { display: 'system' })
      return null
  }
}
