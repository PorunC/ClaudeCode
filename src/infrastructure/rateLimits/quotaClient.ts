import type Anthropic from '@anthropic-ai/sdk'
import type { MessageParam } from '@anthropic-ai/sdk/resources/index.mjs'

export type QuotaStatusRequest = {
  client: Anthropic
  model: string
  betas: string[]
  metadata: { user_id: string }
}

/** Execute the minimal Anthropic request used to inspect quota headers. */
export async function requestQuotaStatusHeaders({
  client,
  model,
  betas,
  metadata,
}: QuotaStatusRequest): Promise<globalThis.Headers> {
  const messages: MessageParam[] = [{ role: 'user', content: 'quota' }]
  // biome-ignore lint/plugin: quota check needs raw response access via asResponse()
  const response = await client.beta.messages
    .create({
      model,
      max_tokens: 1,
      messages,
      metadata,
      ...(betas.length > 0 ? { betas } : {}),
    })
    .asResponse()
  return response.headers
}
