import { createRenameSessionUseCase } from '../../bootstrap/sessionNaming.js'
import { getSessionId } from '../../bootstrap/state.js'
import { getMessagesAfterCompactBoundary } from '../../bootstrap/compactBoundary.js'
import { startBridgeSessionTitleSync } from '../../infrastructure/bridge/sessionTitle.js'
import {
  getCurrentSessionTranscriptPath,
  persistCustomSessionTitle,
  persistSessionAgentName,
} from '../../infrastructure/session/sessionNamePersistence.js'
import { runRenameCommand } from '../../presentation/commands/rename.js'
import type { ToolUseContext } from '../../Tool.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'
import { isTeammate } from '../../utils/teammate.js'
import { generateSessionName } from '../../bootstrap/sessionNameGeneration.js'

// This legacy command module remains the compatibility composition point until
// the restored command registry cycle can be split without an SCC regression.
const renameSession = createRenameSessionUseCase({
  isTeammate,
  generateName: (messages, signal) =>
    generateSessionName(getMessagesAfterCompactBoundary(messages), signal),
  getPersistenceTarget: () => ({
    sessionId: getSessionId(),
    transcriptPath: getCurrentSessionTranscriptPath(),
  }),
  persistCustomTitle: persistCustomSessionTitle,
  persistAgentName: persistSessionAgentName,
  startBridgeTitleSync: startBridgeSessionTitleSync,
})
export async function call(
  onDone: LocalJSXCommandOnDone,
  context: ToolUseContext & LocalJSXCommandContext,
  args: string,
): Promise<null> {
  return runRenameCommand(
    renameSession,
    onDone,
    {
      messages: context.messages,
      signal: context.abortController.signal,
      getBridgeSessionId: () => context.getAppState().replBridgeSessionId,
      setDisplayedName: name =>
        context.setAppState(prev => ({
          ...prev,
          standaloneAgentContext: {
            ...prev.standaloneAgentContext,
            name,
          },
        })),
    },
    args,
  )
}
