import type { AgentColorName } from '../../domain/agents/colors.js'
import { selectSessionColor } from '../../domain/session/sessionColor.js'

export type ChangeSessionColorDependencies = {
  isTeammate(): boolean
  getSessionId(): string
  persistColor(sessionId: string, color: string): Promise<void>
}

export type ChangeSessionColorResult =
  | { kind: 'forbidden-for-teammate' }
  | { kind: 'missing-color' }
  | { kind: 'invalid-color'; color: string }
  | { kind: 'reset' }
  | { kind: 'changed'; color: AgentColorName }

export type ChangeSessionColorUseCase = (
  input: string | undefined,
) => Promise<ChangeSessionColorResult>

/** Validate and persist a session color while leaving UI state to Presentation. */
export async function changeSessionColor(
  dependencies: ChangeSessionColorDependencies,
  input: string | undefined,
): Promise<ChangeSessionColorResult> {
  if (dependencies.isTeammate()) {
    return { kind: 'forbidden-for-teammate' }
  }

  const selection = selectSessionColor(input)
  if (selection.kind === 'missing') return { kind: 'missing-color' }
  if (selection.kind === 'invalid') {
    return { kind: 'invalid-color', color: selection.color }
  }

  const sessionId = dependencies.getSessionId()
  if (selection.kind === 'reset') {
    // The default sentinel survives truthiness guards during session restore.
    await dependencies.persistColor(sessionId, 'default')
    return { kind: 'reset' }
  }

  await dependencies.persistColor(sessionId, selection.color)
  return { kind: 'changed', color: selection.color }
}
