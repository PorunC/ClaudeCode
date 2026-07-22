import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'
import type { UUID } from 'crypto'
import type {
  RemoteControlInboundContent,
  RemoteControlInboundMessageFields,
  RemoteControlInboundPrompt,
} from '../../application/bridge/handleRemoteControlInboundMessage.js'
import { extractInboundMessageFields } from '../../bridge/inboundMessages.js'
import type { SDKMessage } from '../../entrypoints/agentSdkTypes.js'
import { enqueue } from '../../utils/messageQueueManager.js'

export function extractRemoteControlInboundMessageFields(
  message: unknown,
): RemoteControlInboundMessageFields | undefined {
  return extractInboundMessageFields(message as SDKMessage)
}

export async function loadRemoteControlInboundContentResolver(): Promise<
  (
    message: unknown,
    content: RemoteControlInboundContent,
  ) => Promise<RemoteControlInboundContent>
> {
  const { resolveAndPrepend } = await import(
    '../../bridge/inboundAttachments.js'
  )
  return (message, content) =>
    resolveAndPrepend(
      message,
      content as string | Array<ContentBlockParam>,
    )
}

export function publishRemoteControlInboundPrompt(
  prompt: RemoteControlInboundPrompt,
): void {
  enqueue({
    value: prompt.content as string | Array<ContentBlockParam>,
    mode: 'prompt',
    uuid: prompt.uuid as UUID | undefined,
    skipSlashCommands: prompt.skipSlashCommands,
    bridgeOrigin: prompt.bridgeOrigin,
  })
}
