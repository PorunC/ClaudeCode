import { getIsNonInteractiveSession } from '../../bootstrap/state.js'
import { commandAvailability } from '../../bootstrap/commandAvailability.js'
import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type ExtraUsageCommandLoader = () => Promise<LocalJSXCommandModule>

let loadExtraUsageCommand: ExtraUsageCommandLoader | undefined

/** Compose interactive extra usage without coupling the registry to its UI. */
export function configureExtraUsageCommandLoader(
  loader: ExtraUsageCommandLoader,
): void {
  loadExtraUsageCommand = loader
}

async function loadConfiguredExtraUsageCommand(): Promise<
  LocalJSXCommandModule
> {
  if (!loadExtraUsageCommand) {
    throw new Error('Extra usage command runtime was not configured')
  }
  return loadExtraUsageCommand()
}

export const extraUsage = {
  type: 'local-jsx',
  name: 'extra-usage',
  description: 'Configure extra usage to keep working when limits are hit',
  isEnabled: () =>
    commandAvailability.isExtraUsageAllowed() && !getIsNonInteractiveSession(),
  load: loadConfiguredExtraUsageCommand,
} satisfies Command

export const extraUsageNonInteractive = {
  type: 'local',
  name: 'extra-usage',
  supportsNonInteractive: true,
  description: 'Configure extra usage to keep working when limits are hit',
  isEnabled: () =>
    commandAvailability.isExtraUsageAllowed() && getIsNonInteractiveSession(),
  get isHidden() {
    return !getIsNonInteractiveSession()
  },
  load: () => import('./extra-usage-noninteractive.js'),
} satisfies Command
