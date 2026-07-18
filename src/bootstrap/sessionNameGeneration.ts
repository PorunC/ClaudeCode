import {
  generateSessionName as generateName,
  type GenerateSessionNameDependencies,
} from '../application/session/generateSessionName.js'
import {
  extractConversationText,
  parseGeneratedSessionName,
} from '../domain/session/sessionName.js'
import { requestGeneratedSessionName } from '../infrastructure/session/sessionNameClient.js'
import type { Message } from '../types/message.js'
import { logForDebugging } from '../utils/debug.js'
import { errorMessage } from '../utils/errors.js'
import { safeParseJSON } from '../utils/json.js'

const dependencies: GenerateSessionNameDependencies<Message> = {
  extractConversationText,
  requestName: requestGeneratedSessionName,
  parseName: text => parseGeneratedSessionName(safeParseJSON(text)),
  reportFailure: error => {
    // Automatic bridge naming makes network failures routine, so avoid the
    // persistent error log used for unexpected failures.
    logForDebugging(`generateSessionName failed: ${errorMessage(error)}`, {
      level: 'error',
    })
  },
}

export function generateSessionName(
  messages: Message[],
  signal: AbortSignal,
): Promise<string | null> {
  return generateName(dependencies, messages, signal)
}
