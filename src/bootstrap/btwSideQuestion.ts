import type { BtwSideQuestionRuntime } from '../application/ports/btwSideQuestion.js'
import { getMessagesAfterCompactBoundary } from './compactBoundary.js'
import {
  getSystemContext,
  getUserContext,
} from './conversationContext.js'
import { getSystemPrompt } from '../constants/prompts.js'
import type { ToolUseContext } from '../Tool.js'
import type { Message } from '../types/message.js'
import { saveGlobalConfig } from '../utils/config.js'
import {
  type CacheSafeParams,
  getLastCacheSafeParams,
} from '../utils/forkedAgent.js'
import { runSideQuestion } from '../utils/sideQuestion.js'
import { asSystemPrompt } from '../utils/systemPromptType.js'

export type BtwSideQuestionDependencies = {
  getLastCacheSafeParams: typeof getLastCacheSafeParams
  getMessagesAfterCompactBoundary: typeof getMessagesAfterCompactBoundary
  getSystemPrompt: typeof getSystemPrompt
  getUserContext: typeof getUserContext
  getSystemContext: typeof getSystemContext
  runSideQuestion: typeof runSideQuestion
  recordUse(): void
}

function stripInProgressAssistantMessage(messages: Message[]): Message[] {
  const last = messages.at(-1)
  if (last?.type === 'assistant' && last.message.stop_reason === null) {
    return messages.slice(0, -1)
  }
  return messages
}

export function createBtwSideQuestionRuntime(
  dependencies: BtwSideQuestionDependencies,
): BtwSideQuestionRuntime<ToolUseContext> {
  async function buildCacheSafeParams(
    context: ToolUseContext,
  ): Promise<CacheSafeParams> {
    const forkContextMessages =
      dependencies.getMessagesAfterCompactBoundary(
        stripInProgressAssistantMessage(context.messages),
      )
    const saved = dependencies.getLastCacheSafeParams()
    if (saved) {
      return {
        systemPrompt: saved.systemPrompt,
        userContext: saved.userContext,
        systemContext: saved.systemContext,
        toolUseContext: context,
        forkContextMessages,
      }
    }

    const [rawSystemPrompt, userContext, systemContext] = await Promise.all([
      dependencies.getSystemPrompt(
        context.options.tools,
        context.options.mainLoopModel,
        [],
        context.options.mcpClients,
      ),
      dependencies.getUserContext(),
      dependencies.getSystemContext(),
    ])
    return {
      systemPrompt: asSystemPrompt(rawSystemPrompt),
      userContext,
      systemContext,
      toolUseContext: context,
      forkContextMessages,
    }
  }

  return Object.freeze({
    recordUse: dependencies.recordUse,
    async ask({ question, context }) {
      return dependencies.runSideQuestion({
        question,
        cacheSafeParams: await buildCacheSafeParams(context),
      })
    },
  })
}

export const btwSideQuestionRuntime = createBtwSideQuestionRuntime({
  getLastCacheSafeParams,
  getMessagesAfterCompactBoundary,
  getSystemPrompt,
  getUserContext,
  getSystemContext,
  runSideQuestion,
  recordUse() {
    saveGlobalConfig(current => ({
      ...current,
      btwUseCount: current.btwUseCount + 1,
    }))
  },
})
