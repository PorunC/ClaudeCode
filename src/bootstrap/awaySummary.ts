import { APIUserAbortError } from '@anthropic-ai/sdk'
import {
  generateAwaySummary as generateSummary,
  type GenerateAwaySummaryDependencies,
} from '../application/session/generateAwaySummary.js'
import { requestAwaySummary } from '../infrastructure/session/awaySummaryClient.js'
import { getSessionMemoryContent } from '../services/SessionMemory/sessionMemoryUtils.js'
import type { Message } from '../types/message.js'
import { logForDebugging } from '../utils/debug.js'

const dependencies: GenerateAwaySummaryDependencies<Message> = {
  getSessionMemoryContent,
  requestSummary: requestAwaySummary,
  isUserAbortError: error => error instanceof APIUserAbortError,
  reportApiError: text => {
    logForDebugging(`[awaySummary] API error: ${text}`)
  },
  reportFailure: error => {
    logForDebugging(`[awaySummary] generation failed: ${error}`)
  },
}

export function generateAwaySummary(
  messages: readonly Message[],
  signal: AbortSignal,
): Promise<string | null> {
  return generateSummary(dependencies, messages, signal)
}
