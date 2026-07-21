import type { ToolUseContext } from '../../Tool.js'
import type { Message } from '../../types/message.js'

/** Message and context updates emitted by a tool execution use case. */
export type MessageUpdateLazy<M extends Message = Message> = {
  message: M
  contextModifier?: {
    toolUseID: string
    modifyContext: (context: ToolUseContext) => ToolUseContext
  }
}
