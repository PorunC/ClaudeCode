import { getComposedSendMessageTool } from '../../tools.js'

export type {
  BroadcastOutput,
  Input,
  MessageOutput,
  MessageRouting,
  RequestOutput,
  ResponseOutput,
  SendMessageToolOutput,
  SendMessageToolRuntime,
} from './SendMessageToolCore.js'

/** Preserve the historical singleton while the registry owns composition. */
export const SendMessageTool =
  getComposedSendMessageTool() as ReturnType<
    typeof import('./SendMessageToolCore.js').createSendMessageTool
  >
