import { extractTextContent } from '../../domain/conversation/messageText.js'
import { queryHaiku } from '../../services/api/claude.js'
import { asSystemPrompt } from '../../utils/systemPromptType.js'

const SESSION_NAME_PROMPT =
  'Generate a short kebab-case name (2-4 words) that captures the main topic of this conversation. Use lowercase words separated by hyphens. Examples: "fix-login-bug", "add-auth-feature", "refactor-api-client", "debug-test-failures". Return JSON with a "name" field.'

export type SessionNameClientDependencies = {
  query: typeof queryHaiku
  extractText: typeof extractTextContent
}

const defaultDependencies: SessionNameClientDependencies = {
  query: queryHaiku,
  extractText: extractTextContent,
}

/** Execute the low-output Haiku request used by kebab-case session naming. */
export async function requestGeneratedSessionName(
  conversationText: string,
  signal: AbortSignal,
  dependencies: SessionNameClientDependencies = defaultDependencies,
): Promise<string> {
  const result = await dependencies.query({
    systemPrompt: asSystemPrompt([SESSION_NAME_PROMPT]),
    userPrompt: conversationText,
    outputFormat: {
      type: 'json_schema',
      schema: {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
        additionalProperties: false,
      },
    },
    signal,
    options: {
      querySource: 'rename_generate_name',
      agents: [],
      isNonInteractiveSession: false,
      hasAppendSystemPrompt: false,
      mcpTools: [],
    },
  })

  return dependencies.extractText(result.message.content)
}
