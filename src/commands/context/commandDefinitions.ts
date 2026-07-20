import { getIsNonInteractiveSession } from '../../bootstrap/state.js'
import type { Command } from '../../types/command.js'
import type { ContextUsageAnalysisDependencies } from '../../utils/contextUsageAnalysis.js'

export type ContextCommandLoaders = {
  loadInteractive(): Promise<typeof import('./contextCommand.js')>
  loadNonInteractive(): Promise<
    typeof import('./contextNonInteractiveCommand.js')
  >
}

const productionLoaders: ContextCommandLoaders = {
  loadInteractive: () => import('./contextCommand.js'),
  loadNonInteractive: () => import('./contextNonInteractiveCommand.js'),
}

export function createContextCommands(
  dependencies: ContextUsageAnalysisDependencies,
  loaders: ContextCommandLoaders = productionLoaders,
): { context: Command; contextNonInteractive: Command } {
  const context: Command = {
    name: 'context',
    description: 'Visualize current context usage as a colored grid',
    isEnabled: () => !getIsNonInteractiveSession(),
    type: 'local-jsx',
    async load() {
      const module = await loaders.loadInteractive()
      return {
        call: (onDone, commandContext) =>
          module.call(onDone, commandContext, dependencies),
      }
    },
  }

  const contextNonInteractive: Command = {
    type: 'local',
    name: 'context',
    supportsNonInteractive: true,
    description: 'Show current context usage',
    get isHidden() {
      return !getIsNonInteractiveSession()
    },
    isEnabled() {
      return getIsNonInteractiveSession()
    },
    async load() {
      const module = await loaders.loadNonInteractive()
      return {
        call: (args, commandContext) =>
          module.call(args, commandContext, dependencies),
      }
    },
  }

  return { context, contextNonInteractive }
}
