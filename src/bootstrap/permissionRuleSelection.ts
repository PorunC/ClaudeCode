import {
  getRuleByContentsForToolName as selectRulesByContent,
  type PermissionBehavior,
  type PermissionRule,
  type PermissionRuleSelectionContext,
} from '../domain/permissions/ruleSelection.js'
import { permissionRuleValueFromString } from '../utils/permissions/permissionRuleParser.js'

/** Bind persisted permission-rule parsing to the pure Domain selector. */
export function getRuleByContentsForToolName(
  context: PermissionRuleSelectionContext,
  toolName: string,
  behavior: PermissionBehavior,
): Map<string, PermissionRule> {
  return selectRulesByContent(
    context,
    toolName,
    behavior,
    permissionRuleValueFromString,
  )
}
