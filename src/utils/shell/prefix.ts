import { shouldUseCommandPrefixSystemPolicy } from '../../bootstrap/commandPrefixPolicy.js'
import {
  createCommandPrefixExtractor as createInfrastructureCommandPrefixExtractor,
  createSubcommandPrefixExtractor,
  type PrefixExtractorConfig as InfrastructurePrefixExtractorConfig,
} from '../../infrastructure/shell/commandPrefixExtractor.js'

// Compatibility facade for the established command prefix extractor path.
export type {
  CommandPrefixResult,
  CommandSubcommandPrefixResult,
} from '../../application/ports/commandPrefix.js'
export { createSubcommandPrefixExtractor }

export type PrefixExtractorConfig = Omit<
  InfrastructurePrefixExtractorConfig,
  'useSystemPromptPolicySpec'
>

export function createCommandPrefixExtractor(config: PrefixExtractorConfig) {
  return createInfrastructureCommandPrefixExtractor({
    ...config,
    useSystemPromptPolicySpec: shouldUseCommandPrefixSystemPolicy,
  })
}
