import type {
  PermissionRule,
  PermissionRuleSource,
  PermissionRuleValue,
} from './ruleSelection.js'

type PermissionRequestResult = {
  behavior: 'allow' | 'deny' | 'ask' | 'passthrough'
}

export type PermissionRequestReason =
  | { type: 'rule'; rule: PermissionRule }
  | { type: 'mode'; mode: string }
  | {
      type: 'subcommandResults'
      reasons: ReadonlyMap<string, PermissionRequestResult>
    }
  | { type: 'permissionPromptTool'; permissionPromptToolName: string }
  | { type: 'hook'; hookName: string; reason?: string }
  | { type: 'asyncAgent'; reason: string }
  | { type: 'sandboxOverride' }
  | { type: 'classifier'; classifier: string; reason: string }
  | { type: 'workingDir'; reason: string }
  | { type: 'safetyCheck'; reason: string }
  | { type: 'other'; reason: string }

export type PermissionRequestMessageDependencies = {
  formatClassifierMessage?: (
    classifier: string,
    toolName: string,
    reason: string,
  ) => string
  formatRuleValue(ruleValue: PermissionRuleValue): string
  formatRuleSource(source: PermissionRuleSource): string
  stripOutputRedirections(command: string): {
    commandWithoutRedirections: string
    redirections: readonly unknown[]
  }
  formatModeTitle(mode: string): string
  plural(count: number, singular: string, plural?: string): string
}

/** Format permission-request copy without reading runtime state or feature gates. */
export function formatPermissionRequestMessage(
  toolName: string,
  decisionReason: PermissionRequestReason | undefined,
  dependencies: PermissionRequestMessageDependencies,
): string {
  if (decisionReason) {
    if (
      decisionReason.type === 'classifier' &&
      dependencies.formatClassifierMessage
    ) {
      return dependencies.formatClassifierMessage(
        decisionReason.classifier,
        toolName,
        decisionReason.reason,
      )
    }

    switch (decisionReason.type) {
      case 'hook':
        return decisionReason.reason
          ? `Hook '${decisionReason.hookName}' blocked this action: ${decisionReason.reason}`
          : `Hook '${decisionReason.hookName}' requires approval for this ${toolName} command`
      case 'rule': {
        const ruleString = dependencies.formatRuleValue(
          decisionReason.rule.ruleValue,
        )
        const sourceString = dependencies.formatRuleSource(
          decisionReason.rule.source,
        )
        return `Permission rule '${ruleString}' from ${sourceString} requires approval for this ${toolName} command`
      }
      case 'subcommandResults': {
        const needsApproval: string[] = []
        for (const [command, result] of decisionReason.reasons) {
          if (result.behavior !== 'ask' && result.behavior !== 'passthrough') {
            continue
          }
          if (toolName === 'Bash') {
            const { commandWithoutRedirections, redirections } =
              dependencies.stripOutputRedirections(command)
            needsApproval.push(
              redirections.length > 0 ? commandWithoutRedirections : command,
            )
          } else {
            needsApproval.push(command)
          }
        }
        if (needsApproval.length > 0) {
          const count = needsApproval.length
          return `This ${toolName} command contains multiple operations. The following ${dependencies.plural(count, 'part')} ${dependencies.plural(count, 'requires', 'require')} approval: ${needsApproval.join(', ')}`
        }
        return `This ${toolName} command contains multiple operations that require approval`
      }
      case 'permissionPromptTool':
        return `Tool '${decisionReason.permissionPromptToolName}' requires approval for this ${toolName} command`
      case 'sandboxOverride':
        return 'Run outside of the sandbox'
      case 'workingDir':
      case 'safetyCheck':
      case 'other':
      case 'asyncAgent':
        return decisionReason.reason
      case 'mode':
        return `Current permission mode (${dependencies.formatModeTitle(decisionReason.mode)}) requires approval for this ${toolName} command`
      case 'classifier':
        break
    }
  }

  return `Claude requested permissions to use ${toolName}, but you haven't granted it yet.`
}
