import type { PermissionDecisionReason } from '../../types/permissions.js'

export type ToolDecisionBehavior = 'allow' | 'deny'

/**
 * Map a permission rule origin to the documented OTel source vocabulary.
 * Session grants are temporary, persisted user grants are permanent, and
 * user-authored denies are user_reject regardless of persistence.
 */
export function ruleSourceToOTelSource(
  ruleSource: string,
  behavior: ToolDecisionBehavior,
): string {
  switch (ruleSource) {
    case 'session':
      return behavior === 'allow' ? 'user_temporary' : 'user_reject'
    case 'localSettings':
    case 'userSettings':
      return behavior === 'allow' ? 'user_permanent' : 'user_reject'
    default:
      return 'config'
  }
}

/**
 * Map a permission decision reason to the OTel source label used by the
 * non-interactive tool_decision event.
 */
export function decisionReasonToOTelSource(
  reason: PermissionDecisionReason | undefined,
  behavior: ToolDecisionBehavior,
): string {
  if (!reason) {
    return 'config'
  }

  switch (reason.type) {
    case 'permissionPromptTool': {
      // The SDK host may provide the exact classification. Without it, an
      // allow is conservatively treated as temporary and a deny as rejection.
      const toolResult = reason.toolResult as
        | { decisionClassification?: string }
        | undefined
      const classified = toolResult?.decisionClassification
      if (
        classified === 'user_temporary' ||
        classified === 'user_permanent' ||
        classified === 'user_reject'
      ) {
        return classified
      }
      return behavior === 'allow' ? 'user_temporary' : 'user_reject'
    }
    case 'rule':
      return ruleSourceToOTelSource(reason.rule.source, behavior)
    case 'hook':
      return 'hook'
    case 'mode':
    case 'classifier':
    case 'subcommandResults':
    case 'asyncAgent':
    case 'sandboxOverride':
    case 'workingDir':
    case 'safetyCheck':
    case 'other':
      return 'config'
    default: {
      const _exhaustive: never = reason
      return 'config'
    }
  }
}
