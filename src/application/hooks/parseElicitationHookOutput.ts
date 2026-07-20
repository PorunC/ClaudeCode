import type { HookBlockingError } from '../../domain/hooks/hookOutputInterpretation.js'

export type ElicitationHookExecutionResult = {
  command: string
  succeeded: boolean
  output: string
  blocked: boolean
}

export type ElicitationSyncHookOutput<Content> = {
  decision?: string
  reason?: string
  hookSpecificOutput?: {
    hookEventName: string
    action?: 'accept' | 'decline' | 'cancel'
    content?: Content
  }
}

export type ParsedElicitationHookOutput<Content> = {
  response?: {
    action: 'accept' | 'decline' | 'cancel'
    content?: Content
  }
  blockingError?: HookBlockingError
}

export type ElicitationHookOutputParsingDependencies<Content> = Readonly<{
  parseSyncHookOutput(
    json: string,
  ): ElicitationSyncHookOutput<Content> | undefined
}>

/** Parse the silent non-REPL elicitation hook response protocol. */
export function createElicitationHookOutputParser<Content>(
  dependencies: ElicitationHookOutputParsingDependencies<Content>,
): (
  result: ElicitationHookExecutionResult,
  expectedEventName: 'Elicitation' | 'ElicitationResult',
) => ParsedElicitationHookOutput<Content> {
  return (result, expectedEventName) => {
    if (result.blocked && !result.succeeded) {
      return {
        blockingError: {
          blockingError: result.output || 'Elicitation blocked by hook',
          command: result.command,
        },
      }
    }

    if (!result.output.trim()) return {}

    const trimmed = result.output.trim()
    if (!trimmed.startsWith('{')) return {}

    try {
      const parsed = dependencies.parseSyncHookOutput(trimmed)
      if (!parsed) return {}

      if (parsed.decision === 'block' || result.blocked) {
        return {
          blockingError: {
            blockingError: parsed.reason || 'Elicitation blocked by hook',
            command: result.command,
          },
        }
      }

      const specific = parsed.hookSpecificOutput
      if (!specific || specific.hookEventName !== expectedEventName) return {}
      if (!specific.action) return {}

      const response = {
        action: specific.action,
        content: specific.content,
      }
      const output: ParsedElicitationHookOutput<Content> = { response }

      if (specific.action === 'decline') {
        output.blockingError = {
          blockingError:
            parsed.reason ||
            (expectedEventName === 'Elicitation'
              ? 'Elicitation denied by hook'
              : 'Elicitation result blocked by hook'),
          command: result.command,
        }
      }

      return output
    } catch {
      return {}
    }
  }
}
