import {
  createBaseHookInput as createBaseHookInputUseCase,
  type BaseHookAgentInfo,
  type BaseHookInput,
  type BaseHookInputDependencies,
} from '../application/hooks/createBaseHookInput.js'
import { getCwd } from '../utils/cwd.js'
import { getTranscriptPathForSession } from './sessionTranscriptPaths.js'
import { getMainThreadAgentType, getSessionId } from './state.js'

const dependencies: BaseHookInputDependencies = {
  getSessionId,
  getMainThreadAgentType,
  getTranscriptPathForSession,
  getCwd,
}

/** Production composition for the common hook payload. */
export function createBaseHookInput(
  permissionMode?: string,
  sessionId?: string,
  agentInfo?: BaseHookAgentInfo,
): BaseHookInput {
  return createBaseHookInputUseCase(
    dependencies,
    permissionMode,
    sessionId,
    agentInfo,
  )
}
