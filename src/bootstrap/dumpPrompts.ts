import { join } from 'path'
import { createPromptDumpTracker } from '../application/telemetry/promptDumpTracker.js'
import {
  appendPromptDumpEntries,
  appendPromptDumpResponse,
  capturePromptDumpResponse,
  hashPromptDumpString,
} from '../infrastructure/telemetry/promptDumpStorage.js'
import { createPromptDumpFetch } from '../infrastructure/telemetry/promptDumpFetch.js'
import { getClaudeConfigHomeDir } from '../utils/envUtils.js'
import { jsonParse, jsonStringify } from '../utils/slowOperations.js'
import { getSessionId } from './state.js'

const isInternalUser = () => process.env.USER_TYPE === 'ant'

const tracker = createPromptDumpTracker({
  isInternalUser,
  nowIso: () => new Date().toISOString(),
  parseJson: jsonParse,
  serializeJson: jsonStringify,
  hashString: hashPromptDumpString,
  appendEntries: appendPromptDumpEntries,
})

export const getLastApiRequests = tracker.getLastApiRequests
export const clearApiRequestCache = tracker.clearApiRequestCache
export const clearDumpState = tracker.clearDumpState
export const clearAllDumpState = tracker.clearAllDumpState
export const addApiRequestToCache = tracker.addApiRequestToCache

export function getDumpPromptsPath(agentIdOrSessionId?: string): string {
  return join(
    getClaudeConfigHomeDir(),
    'dump-prompts',
    `${agentIdOrSessionId ?? getSessionId()}.jsonl`,
  )
}

export function createDumpPromptsFetch(agentIdOrSessionId: string) {
  const filePath = getDumpPromptsPath(agentIdOrSessionId)
  return createPromptDumpFetch({
    agentIdOrSessionId,
    filePath,
    tracker,
    isInternalUser,
    captureResponse: (response, timestamp, path) =>
      capturePromptDumpResponse(response, timestamp, path, {
        parseJson: jsonParse,
        serializeJson: jsonStringify,
        appendFile: appendPromptDumpResponse,
      }),
  })
}
