import {
  createSubmitTranscriptShare,
  type TranscriptShareResult,
  type TranscriptShareTrigger,
} from '../application/feedback/submitTranscriptShare.js'
import { normalizeMessagesForAPI } from './apiMessageNormalization.js'
import {
  extractAgentIdsFromMessages,
  loadSubagentTranscripts,
} from '../utils/sessionStorage.js'
import { loadRawTranscriptForSharing } from '../infrastructure/session/transcriptShareFile.js'
import { sendTranscriptShareRequest } from '../infrastructure/feedback/transcriptShareClient.js'
import { redactSensitiveInfo } from '../shared/security/redactSensitiveInfo.js'
import { errorMessage } from '../utils/errors.js'
import { logForDebugging } from '../utils/debug.js'
import { jsonStringify } from '../utils/slowOperations.js'

const submitTranscriptShareDependencies = {
  normalizeMessages: normalizeMessagesForAPI,
  extractAgentIds: extractAgentIdsFromMessages,
  loadSubagentTranscripts,
  loadRawTranscript: () =>
    loadRawTranscriptForSharing({
      logWarning: message => logForDebugging(message, { level: 'warn' }),
    }),
  version: () => MACRO.VERSION,
  platform: () => process.platform,
  stringify: jsonStringify,
  redact: redactSensitiveInfo,
  send: sendTranscriptShareRequest,
  logInfo: message => logForDebugging(message, { level: 'info' }),
  logError: error =>
    logForDebugging(errorMessage(error), { level: 'error' }),
}

export const submitTranscriptShare = createSubmitTranscriptShare(
  submitTranscriptShareDependencies,
)

export type { TranscriptShareResult, TranscriptShareTrigger }
