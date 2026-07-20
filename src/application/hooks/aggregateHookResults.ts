import type { HookBlockingError } from '../../domain/hooks/hookBlockingError.js'
import type { HookResult } from '../ports/agentHook.js'
import type { HookResultMessage } from '../../types/message.js'

export type AggregatedHookResult = {
  message?: HookResultMessage
  blockingError?: HookBlockingError
  preventContinuation?: boolean
  stopReason?: string
  hookPermissionDecisionReason?: string
  hookSource?: string
  permissionBehavior?: HookResult['permissionBehavior']
  additionalContexts?: string[]
  initialUserMessage?: string
  updatedInput?: Record<string, unknown>
  updatedMCPToolOutput?: unknown
  permissionRequestResult?: HookResult['permissionRequestResult']
  watchPaths?: string[]
  elicitationResponse?: HookResult['elicitationResponse']
  elicitationResultResponse?: HookResult['elicitationResultResponse']
  retry?: boolean
}

export type HookOutcomeCounts = {
  success: number
  blocking: number
  non_blocking_error: number
  cancelled: number
}

export type HookSystemMessageInput<Event extends string> = {
  content: string
  hookName: string
  toolUseID: string
  hookEvent: Event
}

export type AggregateHookResultsDependencies<Event extends string> = Readonly<{
  describeHook(hook: HookResult['hook']): string
  createSystemMessage(
    input: HookSystemMessageInput<Event>,
  ): HookResultMessage
  getHookSource(hook: HookResult['hook']): string | undefined
  notifySessionHook?(result: HookResult): void
  log(message: string): void
}>

export type AggregateHookResultsInput<Event extends string> = {
  results: AsyncIterable<HookResult>
  hookEvent: Event
  hookName: string
  toolUseID: string
}

/** Project concrete Hook results into the incremental application result stream. */
export async function* aggregateHookResults<Event extends string>(
  {
    results,
    hookEvent,
    hookName,
    toolUseID,
  }: AggregateHookResultsInput<Event>,
  dependencies: AggregateHookResultsDependencies<Event>,
): AsyncGenerator<AggregatedHookResult, HookOutcomeCounts> {
  const outcomes: HookOutcomeCounts = {
    success: 0,
    blocking: 0,
    non_blocking_error: 0,
    cancelled: 0,
  }
  let permissionBehavior: HookResult['permissionBehavior']

  for await (const result of results) {
    outcomes[result.outcome]++

    if (result.preventContinuation) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) requested preventContinuation`,
      )
      yield {
        preventContinuation: true,
        stopReason: result.stopReason,
      }
    }

    if (result.blockingError) {
      yield { blockingError: result.blockingError }
    }

    if (result.message) {
      yield { message: result.message }
    }

    if (result.systemMessage) {
      yield {
        message: dependencies.createSystemMessage({
          content: result.systemMessage,
          hookName,
          toolUseID,
          hookEvent,
        }),
      }
    }

    if (result.additionalContext) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) provided additionalContext (${result.additionalContext.length} chars)`,
      )
      yield { additionalContexts: [result.additionalContext] }
    }

    if (result.initialUserMessage) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) provided initialUserMessage (${result.initialUserMessage.length} chars)`,
      )
      yield { initialUserMessage: result.initialUserMessage }
    }

    if (result.watchPaths && result.watchPaths.length > 0) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) provided ${result.watchPaths.length} watchPaths`,
      )
      yield { watchPaths: result.watchPaths }
    }

    if (result.updatedMCPToolOutput) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) replaced MCP tool output`,
      )
      yield { updatedMCPToolOutput: result.updatedMCPToolOutput }
    }

    if (result.permissionBehavior) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) returned permissionDecision: ${result.permissionBehavior}${result.hookPermissionDecisionReason ? ` (reason: ${result.hookPermissionDecisionReason})` : ''}`,
      )
      switch (result.permissionBehavior) {
        case 'deny':
          permissionBehavior = 'deny'
          break
        case 'ask':
          if (permissionBehavior !== 'deny') permissionBehavior = 'ask'
          break
        case 'allow':
          if (!permissionBehavior) permissionBehavior = 'allow'
          break
        case 'passthrough':
          break
      }
    }

    if (permissionBehavior !== undefined) {
      const updatedInput =
        result.updatedInput &&
        (result.permissionBehavior === 'allow' ||
          result.permissionBehavior === 'ask')
          ? result.updatedInput
          : undefined
      if (updatedInput) {
        dependencies.log(
          `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) modified tool input keys: [${Object.keys(updatedInput).join(', ')}]`,
        )
      }
      yield {
        permissionBehavior,
        hookPermissionDecisionReason: result.hookPermissionDecisionReason,
        hookSource: dependencies.getHookSource(result.hook),
        updatedInput,
      }
    }

    if (result.updatedInput && result.permissionBehavior === undefined) {
      dependencies.log(
        `Hook ${hookEvent} (${dependencies.describeHook(result.hook)}) modified tool input keys: [${Object.keys(result.updatedInput).join(', ')}]`,
      )
      yield { updatedInput: result.updatedInput }
    }

    if (result.permissionRequestResult) {
      yield { permissionRequestResult: result.permissionRequestResult }
    }
    if (result.retry) yield { retry: result.retry }
    if (result.elicitationResponse) {
      yield { elicitationResponse: result.elicitationResponse }
    }
    if (result.elicitationResultResponse) {
      yield { elicitationResultResponse: result.elicitationResultResponse }
    }

    if (result.hook.type !== 'callback') {
      dependencies.notifySessionHook?.(result)
    }
  }

  return outcomes
}
