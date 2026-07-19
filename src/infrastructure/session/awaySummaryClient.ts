import type { AwaySummaryResponse } from '../../application/session/generateAwaySummary.js'
import { getAssistantMessageText } from '../../domain/conversation/messageText.js'
import { createUserMessage } from '../../infrastructure/messages/createUserMessage.js'
import { getEmptyToolPermissionContext } from '../../Tool.js'
import type { Message } from '../../types/message.js'
import { getSmallFastModel } from '../../utils/model/model.js'
import { asSystemPrompt } from '../../utils/systemPromptType.js'
import { queryModelWithoutStreaming } from '../../services/api/claude.js'

export type AwaySummaryClientDependencies = {
  createPromptMessage(content: string): Message
  query: typeof queryModelWithoutStreaming
  extractAssistantText: typeof getAssistantMessageText
  getModel(): string
  getToolPermissionContext: typeof getEmptyToolPermissionContext
}

const defaultDependencies: AwaySummaryClientDependencies = {
  createPromptMessage: content => createUserMessage({ content }),
  query: queryModelWithoutStreaming,
  extractAssistantText: getAssistantMessageText,
  getModel: getSmallFastModel,
  getToolPermissionContext: getEmptyToolPermissionContext,
}

export function buildAwaySummaryPrompt(memory: string | null): string {
  const memoryBlock = memory
    ? `Session memory (broader context):\n${memory}\n\n`
    : ''
  return `${memoryBlock}The user stepped away and is coming back. Write exactly 1-3 short sentences. Start by stating the high-level task — what they are building or debugging, not implementation details. Next: the concrete next step. Skip status reports and commit recaps.`
}

/** Execute the concrete model request used by the away-summary workflow. */
export async function requestAwaySummary(
  messages: readonly Message[],
  memory: string | null,
  signal: AbortSignal,
  dependencies: AwaySummaryClientDependencies = defaultDependencies,
): Promise<AwaySummaryResponse> {
  const queryMessages = [
    ...messages,
    dependencies.createPromptMessage(buildAwaySummaryPrompt(memory)),
  ]
  const response = await dependencies.query({
    messages: queryMessages,
    systemPrompt: asSystemPrompt([]),
    thinkingConfig: { type: 'disabled' },
    tools: [],
    signal,
    options: {
      getToolPermissionContext: async () =>
        dependencies.getToolPermissionContext(),
      model: dependencies.getModel(),
      toolChoice: undefined,
      isNonInteractiveSession: false,
      hasAppendSystemPrompt: false,
      agents: [],
      querySource: 'away_summary',
      mcpTools: [],
      skipCacheWrite: true,
    },
  })

  return {
    isApiErrorMessage: response.isApiErrorMessage,
    text: dependencies.extractAssistantText(response),
  }
}
