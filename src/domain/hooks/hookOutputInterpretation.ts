import type { HookBlockingError } from './hookBlockingError.js'
export type { HookBlockingError } from './hookBlockingError.js'

export type HookPermissionRequestDecision = {
  behavior: 'allow' | 'deny'
  updatedInput?: Record<string, unknown>
}

export type HookSpecificOutput = {
  hookEventName: string
  permissionDecision?: string
  permissionDecisionReason?: string
  updatedInput?: Record<string, unknown>
  additionalContext?: string
  initialUserMessage?: string
  watchPaths?: string[]
  updatedMCPToolOutput?: unknown
  retry?: boolean
  decision?: HookPermissionRequestDecision
  action?: 'accept' | 'decline' | 'cancel'
  content?: unknown
}

export type SyncHookOutput = {
  continue?: boolean
  stopReason?: string
  decision?: string
  reason?: string
  systemMessage?: string
  hookSpecificOutput?: HookSpecificOutput
}

export type InterpretedHookOutput = {
  preventContinuation?: boolean
  stopReason?: string
  permissionBehavior?: 'allow' | 'deny' | 'ask'
  blockingError?: HookBlockingError
  systemMessage?: string
  hookPermissionDecisionReason?: string
  updatedInput?: Record<string, unknown>
  additionalContext?: string
  initialUserMessage?: string
  watchPaths?: string[]
  updatedMCPToolOutput?: unknown
  retry?: boolean
  permissionRequestResult?: HookPermissionRequestDecision
  elicitationResponse?: ElicitationHookResponse
  elicitationResultResponse?: ElicitationHookResponse
}

export type ElicitationHookResponse = {
  action: 'accept' | 'decline' | 'cancel'
  content?: unknown
}

export type HookOutputInterpretation =
  | { kind: 'interpreted'; result: InterpretedHookOutput }
  | {
      kind: 'event-mismatch'
      expectedHookEvent: string
      actualHookEvent: string
      json: SyncHookOutput
    }

/** Interpret a validated synchronous hook response without creating messages. */
export function interpretHookOutput({
  json,
  command,
  expectedHookEvent,
}: {
  json: SyncHookOutput
  command: string
  expectedHookEvent?: string
}): HookOutputInterpretation {
  const result: InterpretedHookOutput = {}

  if (json.continue === false) {
    result.preventContinuation = true
    if (json.stopReason) result.stopReason = json.stopReason
  }

  if (json.decision) {
    switch (json.decision) {
      case 'approve':
        result.permissionBehavior = 'allow'
        break
      case 'block':
        result.permissionBehavior = 'deny'
        result.blockingError = {
          blockingError: json.reason || 'Blocked by hook',
          command,
        }
        break
      default:
        throw new Error(
          `Unknown hook decision type: ${json.decision}. Valid types are: approve, block`,
        )
    }
  }

  if (json.systemMessage) result.systemMessage = json.systemMessage

  if (
    json.hookSpecificOutput?.hookEventName === 'PreToolUse' &&
    json.hookSpecificOutput.permissionDecision
  ) {
    switch (json.hookSpecificOutput.permissionDecision) {
      case 'allow':
        result.permissionBehavior = 'allow'
        break
      case 'deny':
        result.permissionBehavior = 'deny'
        result.blockingError = {
          blockingError: json.reason || 'Blocked by hook',
          command,
        }
        break
      case 'ask':
        result.permissionBehavior = 'ask'
        break
      default:
        throw new Error(
          `Unknown hook permissionDecision type: ${json.hookSpecificOutput.permissionDecision}. Valid types are: allow, deny, ask`,
        )
    }
  }

  if (result.permissionBehavior !== undefined && json.reason !== undefined) {
    result.hookPermissionDecisionReason = json.reason
  }

  const specific = json.hookSpecificOutput
  if (!specific) return { kind: 'interpreted', result }

  if (expectedHookEvent && specific.hookEventName !== expectedHookEvent) {
    return {
      kind: 'event-mismatch',
      expectedHookEvent,
      actualHookEvent: specific.hookEventName,
      json,
    }
  }

  switch (specific.hookEventName) {
    case 'PreToolUse':
      if (specific.permissionDecision) {
        switch (specific.permissionDecision) {
          case 'allow':
            result.permissionBehavior = 'allow'
            break
          case 'deny':
            result.permissionBehavior = 'deny'
            result.blockingError = {
              blockingError:
                specific.permissionDecisionReason ||
                json.reason ||
                'Blocked by hook',
              command,
            }
            break
          case 'ask':
            result.permissionBehavior = 'ask'
            break
        }
      }
      result.hookPermissionDecisionReason = specific.permissionDecisionReason
      if (specific.updatedInput) result.updatedInput = specific.updatedInput
      result.additionalContext = specific.additionalContext
      break
    case 'UserPromptSubmit':
    case 'Setup':
    case 'SubagentStart':
    case 'PostToolUseFailure':
      result.additionalContext = specific.additionalContext
      break
    case 'SessionStart':
      result.additionalContext = specific.additionalContext
      result.initialUserMessage = specific.initialUserMessage
      if ('watchPaths' in specific && specific.watchPaths) {
        result.watchPaths = specific.watchPaths
      }
      break
    case 'PostToolUse':
      result.additionalContext = specific.additionalContext
      if (specific.updatedMCPToolOutput) {
        result.updatedMCPToolOutput = specific.updatedMCPToolOutput
      }
      break
    case 'PermissionDenied':
      result.retry = specific.retry
      break
    case 'PermissionRequest':
      if (specific.decision) {
        result.permissionRequestResult = specific.decision
        result.permissionBehavior =
          specific.decision.behavior === 'allow' ? 'allow' : 'deny'
        if (
          specific.decision.behavior === 'allow' &&
          specific.decision.updatedInput
        ) {
          result.updatedInput = specific.decision.updatedInput
        }
      }
      break
    case 'Elicitation':
      if (specific.action) {
        result.elicitationResponse = {
          action: specific.action,
          content: specific.content,
        }
        if (specific.action === 'decline') {
          result.blockingError = {
            blockingError: json.reason || 'Elicitation denied by hook',
            command,
          }
        }
      }
      break
    case 'ElicitationResult':
      if (specific.action) {
        result.elicitationResultResponse = {
          action: specific.action,
          content: specific.content,
        }
        if (specific.action === 'decline') {
          result.blockingError = {
            blockingError:
              json.reason || 'Elicitation result blocked by hook',
            command,
          }
        }
      }
      break
  }

  return { kind: 'interpreted', result }
}
