import { getSessionId } from './state.js'

export type ClearConversationSessionEnvironmentComposition = Readonly<{
  isInternalUser(): boolean
  getEnvironmentSessionId(): string | undefined
  getCurrentSessionId(): string
  setEnvironmentSessionId(sessionId: string): void
}>

export type ClearConversationSessionEnvironmentRuntime = Readonly<{
  syncSessionId(): void
}>

/** Preserve the Ant-only subprocess session handoff outside the clear command. */
export function createClearConversationSessionEnvironment(
  composition: ClearConversationSessionEnvironmentComposition,
): ClearConversationSessionEnvironmentRuntime {
  return {
    syncSessionId: () => {
      if (
        composition.isInternalUser() &&
        composition.getEnvironmentSessionId()
      ) {
        composition.setEnvironmentSessionId(composition.getCurrentSessionId())
      }
    },
  }
}

export const clearConversationSessionEnvironment =
  createClearConversationSessionEnvironment({
    isInternalUser: () => process.env.USER_TYPE === 'ant',
    getEnvironmentSessionId: () => process.env.CLAUDE_CODE_SESSION_ID,
    getCurrentSessionId: getSessionId,
    setEnvironmentSessionId: sessionId => {
      process.env.CLAUDE_CODE_SESSION_ID = sessionId
    },
  })
