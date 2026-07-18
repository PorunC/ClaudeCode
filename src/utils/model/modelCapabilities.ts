import { OAUTH_BETA_HEADER } from '../../constants/oauth.js'
import {
  isModelCapabilitiesEligible,
  parseModelCapability,
  saveModelCapabilities,
  type ModelCapability,
} from '../../infrastructure/modelCapabilities/cache.js'
import { getAnthropicClient } from '../../services/api/client.js'
import { isClaudeAISubscriber } from '../auth.js'
import { logForDebugging } from '../debug.js'
import { isEssentialTrafficOnly } from '../privacyLevel.js'

export {
  getModelCapability,
  type ModelCapability,
} from '../../infrastructure/modelCapabilities/cache.js'

export async function refreshModelCapabilities(): Promise<void> {
  if (!isModelCapabilitiesEligible()) return
  if (isEssentialTrafficOnly()) return

  try {
    const anthropic = await getAnthropicClient({ maxRetries: 1 })
    const betas = isClaudeAISubscriber() ? [OAUTH_BETA_HEADER] : undefined
    const parsed: ModelCapability[] = []
    for await (const entry of anthropic.models.list({ betas })) {
      const capability = parseModelCapability(entry)
      if (capability) parsed.push(capability)
    }
    if (parsed.length === 0) return

    if (!(await saveModelCapabilities(parsed))) {
      logForDebugging('[modelCapabilities] cache unchanged, skipping write')
      return
    }

    logForDebugging(`[modelCapabilities] cached ${parsed.length} models`)
  } catch (error) {
    logForDebugging(
      `[modelCapabilities] fetch failed: ${error instanceof Error ? error.message : 'unknown'}`,
    )
  }
}
