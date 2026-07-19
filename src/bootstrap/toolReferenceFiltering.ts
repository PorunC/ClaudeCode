import type { UserMessage } from '../types/message.js'
import {
  stripUnavailableToolReferencesFromUserMessage as stripUnavailableToolReferencesFromUserMessageCore,
  type ToolReferenceFilteringDependencies,
} from '../infrastructure/messages/apiMessageTransforms.js'
import { logForDebugging } from '../utils/debug.js'
import { normalizeLegacyToolName } from '../utils/permissions/permissionRuleParser.js'

const toolReferenceFilteringDependencies: ToolReferenceFilteringDependencies =
  Object.freeze({
    normalizeToolName: normalizeLegacyToolName,
    reportUnavailableToolReference(toolName: string): void {
      logForDebugging(
        `Filtering out tool_reference for unavailable tool: ${toolName}`,
        { level: 'warn' },
      )
    },
  })

export function stripUnavailableToolReferencesFromUserMessage(
  message: UserMessage,
  availableToolNames: ReadonlySet<string>,
): UserMessage {
  return stripUnavailableToolReferencesFromUserMessageCore(
    toolReferenceFilteringDependencies,
    message,
    availableToolNames,
  )
}
