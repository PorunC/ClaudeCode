import type { BashToolInput } from '../../tools/BashTool/BashTool.js'
import { BASH_TOOL_NAME } from '../../tools/BashTool/toolName.js'
import { FILE_EDIT_TOOL_NAME } from '../../tools/FileEditTool/constants.js'
import { FILE_READ_TOOL_NAME } from '../../tools/FileReadTool/prompt.js'
import { FILE_WRITE_TOOL_NAME } from '../../tools/FileWriteTool/prompt.js'
import { NOTEBOOK_EDIT_TOOL_NAME } from '../../tools/NotebookEditTool/constants.js'
import {
  extractMcpToolDetails,
  extractSkillName,
  getFileExtensionForAnalytics,
  getFileExtensionsFromBashCommand,
  isToolDetailsLoggingEnabled,
} from '../../services/analytics/metadata.js'

export type ToolSpanAttributes = Record<
  string,
  string | number | boolean
>

function hasField(
  input: unknown,
  field: string,
): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && field in input
}

/** Build the safe span attributes collected before a tool starts executing. */
export function buildToolSpanAttributes(
  toolName: string,
  input: unknown,
): ToolSpanAttributes {
  const attributes: ToolSpanAttributes = {}
  if (
    (toolName === FILE_READ_TOOL_NAME ||
      toolName === FILE_EDIT_TOOL_NAME ||
      toolName === FILE_WRITE_TOOL_NAME) &&
    hasField(input, 'file_path')
  ) {
    attributes.file_path = String(input.file_path)
  } else if (toolName === BASH_TOOL_NAME && hasField(input, 'command')) {
    attributes.full_command = (input as BashToolInput).command
  }
  return attributes
}

/**
 * Collect optional detailed tool parameters for OTLP tool_result events.
 * The caller may pass the gate explicitly so this function remains easy to
 * test without changing the production environment gate.
 */
export function buildToolParametersForTelemetry(
  toolName: string,
  input: unknown,
  includeDetails = isToolDetailsLoggingEnabled(),
): Record<string, unknown> {
  if (!includeDetails) return {}

  const parameters: Record<string, unknown> = {}
  if (toolName === BASH_TOOL_NAME && hasField(input, 'command')) {
    const bashInput = input as BashToolInput
    const commandParts = bashInput.command.trim().split(/\s+/)
    const bashCommand = commandParts[0] || ''

    Object.assign(parameters, {
      bash_command: bashCommand,
      full_command: bashInput.command,
      ...(bashInput.timeout !== undefined && {
        timeout: bashInput.timeout,
      }),
      ...(bashInput.description !== undefined && {
        description: bashInput.description,
      }),
      ...('dangerouslyDisableSandbox' in bashInput && {
        dangerouslyDisableSandbox: bashInput.dangerouslyDisableSandbox,
      }),
    })
  }

  const mcpDetails = extractMcpToolDetails(toolName)
  if (mcpDetails) {
    parameters.mcp_server_name = mcpDetails.serverName
    parameters.mcp_tool_name = mcpDetails.mcpToolName
  }
  const skillName = extractSkillName(toolName, input)
  if (skillName) {
    parameters.skill_name = skillName
  }

  return parameters
}

/** Extract the sanitized extension associated with a completed tool call. */
export function getToolFileExtensionForAnalytics(
  toolName: string,
  input: unknown,
): ReturnType<typeof getFileExtensionForAnalytics> {
  if (
    (toolName === FILE_READ_TOOL_NAME ||
      toolName === FILE_EDIT_TOOL_NAME ||
      toolName === FILE_WRITE_TOOL_NAME) &&
    hasField(input, 'file_path')
  ) {
    return getFileExtensionForAnalytics(String(input.file_path))
  }
  if (
    toolName === NOTEBOOK_EDIT_TOOL_NAME &&
    hasField(input, 'notebook_path')
  ) {
    return getFileExtensionForAnalytics(String(input.notebook_path))
  }
  if (toolName === BASH_TOOL_NAME && hasField(input, 'command')) {
    const bashInput = input as BashToolInput
    return getFileExtensionsFromBashCommand(
      bashInput.command,
      bashInput._simulatedSedEdit?.filePath,
    )
  }
  return undefined
}
