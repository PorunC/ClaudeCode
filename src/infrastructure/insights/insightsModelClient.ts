import type { AssistantMessage } from '../../types/message.js'
import { queryWithModel } from '../../services/api/claude.js'
import { extractTextContent } from '../../domain/conversation/messageText.js'
import { asSystemPrompt } from '../../utils/systemPromptType.js'
import type { InsightsModelQuery } from '../../application/ports/insightsModel.js'

type QueryRequest = Parameters<typeof queryWithModel>[0]
type QueryResult = Awaited<ReturnType<typeof queryWithModel>>

export type InsightsModelClientSystem = Readonly<{
  query(request: QueryRequest): Promise<QueryResult>
}>

const productionSystem: InsightsModelClientSystem = {
  query: queryWithModel,
}

export function createInsightsModelClient(
  system: InsightsModelClientSystem = productionSystem,
): InsightsModelQuery {
  return {
    async run(
      prompt: string,
      model: string,
      maxOutputTokens: number,
    ): Promise<string> {
      const result: AssistantMessage = await system.query({
        systemPrompt: asSystemPrompt([]),
        userPrompt: prompt,
        signal: new AbortController().signal,
        options: {
          model,
          querySource: 'insights',
          agents: [],
          isNonInteractiveSession: true,
          hasAppendSystemPrompt: false,
          mcpTools: [],
          maxOutputTokensOverride: maxOutputTokens,
        },
      })
      return extractTextContent(result.message.content)
    },
  }
}

export const insightsModelClient = createInsightsModelClient()
