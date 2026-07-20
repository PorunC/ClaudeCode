import { createBranchConversationUseCase } from '../application/session/branchConversation.js'
import {
  createBranchSessionId,
  ensureBranchProjectDirectory,
  loadBranchTranscript,
  saveBranchTranscript,
} from '../infrastructure/session/branchTranscriptStorage.js'
import { logEvent } from '../services/analytics/index.js'
import {
  getProjectDir,
  getTranscriptPath,
  getTranscriptPathForSession,
  saveCustomTitle,
  searchSessionsByCustomTitle,
} from '../utils/sessionStorage.js'
import { getOriginalCwd, getSessionId } from './state.js'

/** Production binding for branching the active conversation. */
export const branchConversationUseCase = createBranchConversationUseCase({
  createSessionId: createBranchSessionId,
  getCurrentSessionId: getSessionId,
  getProjectDirectory: () => getProjectDir(getOriginalCwd()),
  getCurrentTranscriptPath: getTranscriptPath,
  getTranscriptPathForSession,
  ensureProjectDirectory: async path => {
    await ensureBranchProjectDirectory(path)
  },
  loadTranscript: loadBranchTranscript,
  saveTranscript: saveBranchTranscript,
  searchSessionsByTitle: (query, options) =>
    options
      ? searchSessionsByCustomTitle(query, options)
      : searchSessionsByCustomTitle(query),
  saveCustomTitle,
  trackConversationForked: input =>
    logEvent('tengu_conversation_forked', input),
  now: () => new Date(),
})
