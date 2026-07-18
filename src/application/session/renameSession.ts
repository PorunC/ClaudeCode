import type { Message } from '../../types/message.js'
import type { SessionNamePersistenceTarget } from './sessionNamePersistence.js'

export type SessionRenameTarget = SessionNamePersistenceTarget

export type RenameSessionInput = {
  requestedName: string
  messages: Message[]
  signal: AbortSignal
  getBridgeSessionId(): string | undefined
}

export type RenameSessionResult =
  | { kind: 'forbidden-for-teammate' }
  | { kind: 'name-unavailable' }
  | { kind: 'renamed'; name: string }

export type RenameSessionDependencies = {
  isTeammate(): boolean
  generateName(messages: Message[], signal: AbortSignal): Promise<string | null>
  getPersistenceTarget(): SessionRenameTarget
  persistCustomTitle(target: SessionRenameTarget, name: string): Promise<void>
  persistAgentName(target: SessionRenameTarget, name: string): Promise<void>
  startBridgeTitleSync(bridgeSessionId: string, name: string): void
}

export type RenameSessionUseCase = (
  input: RenameSessionInput,
) => Promise<RenameSessionResult>

/** Coordinate a session rename while keeping storage and network I/O behind ports. */
export async function renameSession(
  dependencies: RenameSessionDependencies,
  input: RenameSessionInput,
): Promise<RenameSessionResult> {
  if (dependencies.isTeammate()) {
    return { kind: 'forbidden-for-teammate' }
  }

  let name = input.requestedName.trim()
  if (!name) {
    const generated = await dependencies.generateName(
      input.messages,
      input.signal,
    )
    if (!generated) return { kind: 'name-unavailable' }
    name = generated
  }

  const target = dependencies.getPersistenceTarget()
  await dependencies.persistCustomTitle(target, name)

  const bridgeSessionId = input.getBridgeSessionId()
  if (bridgeSessionId) {
    dependencies.startBridgeTitleSync(bridgeSessionId, name)
  }

  await dependencies.persistAgentName(target, name)
  return { kind: 'renamed', name }
}
