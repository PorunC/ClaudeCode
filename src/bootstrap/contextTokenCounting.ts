import type { Anthropic } from '@anthropic-ai/sdk'
import { countTokensWithFallback as countWithFallback } from '../application/context/tokenCounting.js'
import { errorMessage } from '../utils/errors.js'
import { logError } from '../utils/log.js'
import { logForDebugging } from '../utils/debug.js'
import {
  countMessagesTokensWithAPI,
  countTokensViaHaikuFallback,
} from './apiTokenCounting.js'

const fallbackDependencies = {
  countPrimary: countMessagesTokensWithAPI,
  countFallback: countTokensViaHaikuFallback,
  errorMessage,
  logDebug: logForDebugging,
  logError,
}

export function countTokensWithFallback(
  messages: Anthropic.Beta.Messages.BetaMessageParam[],
  tools: Anthropic.Beta.Messages.BetaToolUnion[],
): Promise<number | null> {
  return countWithFallback(messages, tools, fallbackDependencies)
}
