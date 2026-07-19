import { feature } from 'bun:bundle'
import {
  formatPermissionRequestMessage,
  type PermissionRequestMessageDependencies,
} from '../domain/permissions/permissionRequestMessage.js'
import { extractOutputRedirections } from '../infrastructure/shell/bashCommandParsing.js'
import type {
  PermissionDecisionReason,
  PermissionMode,
} from '../types/permissions.js'
import { plural } from '../utils/stringUtils.js'
import { permissionModeTitle } from '../utils/permissions/PermissionMode.js'
import { permissionRuleValueToString } from '../utils/permissions/permissionRuleParser.js'
import { getSettingSourceDisplayNameLowercase } from '../utils/settings/constants.js'

const dependencies: Omit<
  PermissionRequestMessageDependencies,
  'formatClassifierMessage'
> = {
  formatRuleValue: permissionRuleValueToString,
  formatRuleSource: getSettingSourceDisplayNameLowercase,
  stripOutputRedirections: extractOutputRedirections,
  formatModeTitle: mode => permissionModeTitle(mode as PermissionMode),
  plural,
}

/** Bind compile-time classifier gates and runtime formatters to pure copy rules. */
export function createPermissionRequestMessage(
  toolName: string,
  decisionReason?: PermissionDecisionReason,
): string {
  return formatPermissionRequestMessage(toolName, decisionReason, {
    ...dependencies,
    formatClassifierMessage: feature('BASH_CLASSIFIER')
      ? (classifier, requestedToolName, reason) =>
          `Classifier '${classifier}' requires approval for this ${requestedToolName} command: ${reason}`
      : feature('TRANSCRIPT_CLASSIFIER')
        ? (classifier, requestedToolName, reason) =>
            `Classifier '${classifier}' requires approval for this ${requestedToolName} command: ${reason}`
        : undefined,
  })
}
