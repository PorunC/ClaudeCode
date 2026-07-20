/**
 * Clear command - minimal metadata only.
 * Implementation is lazy-loaded from clear.ts to reduce startup time.
 * Utility functions:
 * - clearSessionCaches: import from './clear/caches.js'
 * - clearConversation: import from './clear/conversation.js'
 */
import type { Command, LocalCommandModule } from '../../types/command.js'

export type ClearCommandLoader = () => Promise<LocalCommandModule>

const compatibilityClearCommandLoader: ClearCommandLoader = () =>
  import('./clear.js')

let loadClearCommand: ClearCommandLoader = compatibilityClearCommandLoader

/** Compose the lazy clear workflow without coupling the registry to it. */
export function configureClearCommandLoader(loader: ClearCommandLoader): void {
  loadClearCommand = loader
}

const clear = {
  type: 'local',
  name: 'clear',
  description: 'Clear conversation history and free up context',
  aliases: ['reset', 'new'],
  supportsNonInteractive: false, // Should just create a new session
  load: () => loadClearCommand(),
} satisfies Command

export default clear
