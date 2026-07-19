import { CANCEL_MESSAGE } from './messageText.js'

export type ToolResultStopMessage = {
  type: 'tool_result'
  content: string
  is_error: true
  tool_use_id: string
}

/** Build the protocol result used when execution stops before a tool runs. */
export function createToolResultStopMessage(
  toolUseID: string,
): ToolResultStopMessage {
  return {
    type: 'tool_result',
    content: CANCEL_MESSAGE,
    is_error: true,
    tool_use_id: toolUseID,
  }
}
