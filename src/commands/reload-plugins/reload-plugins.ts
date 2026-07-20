import { reloadPluginsUseCase } from '../../bootstrap/reloadPlugins.js'
import { runReloadPluginsCommand } from '../../presentation/commands/reloadPlugins.js'
import type { LocalCommandCall } from '../../types/command.js'

/** Compatibility composition point for the lazy-loaded command. */
export const call: LocalCommandCall = (_args, context) =>
  runReloadPluginsCommand(reloadPluginsUseCase, context.setAppState)
