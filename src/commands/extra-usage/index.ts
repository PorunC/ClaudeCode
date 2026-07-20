import { getIsNonInteractiveSession } from '../../bootstrap/state.js'
import type { Command, LocalJSXCommandModule } from '../../types/command.js'
import { isOverageProvisioningAllowed } from '../../utils/auth.js'
import { isEnvTruthy } from '../../utils/envUtils.js'

export type ExtraUsageCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityExtraUsageCommandLoader: ExtraUsageCommandLoader = () =>
  import('./extra-usage.js')

let loadExtraUsageCommand: ExtraUsageCommandLoader =
  compatibilityExtraUsageCommandLoader

/** Compose interactive extra usage without coupling the registry to its UI. */
export function configureExtraUsageCommandLoader(
  loader: ExtraUsageCommandLoader,
): void {
  loadExtraUsageCommand = loader
}

function isExtraUsageAllowed(): boolean {
  if (isEnvTruthy(process.env.DISABLE_EXTRA_USAGE_COMMAND)) {
    return false
  }
  return isOverageProvisioningAllowed()
}

export const extraUsage = {
  type: 'local-jsx',
  name: 'extra-usage',
  description: 'Configure extra usage to keep working when limits are hit',
  isEnabled: () => isExtraUsageAllowed() && !getIsNonInteractiveSession(),
  load: () => loadExtraUsageCommand(),
} satisfies Command

export const extraUsageNonInteractive = {
  type: 'local',
  name: 'extra-usage',
  supportsNonInteractive: true,
  description: 'Configure extra usage to keep working when limits are hit',
  isEnabled: () => isExtraUsageAllowed() && getIsNonInteractiveSession(),
  get isHidden() {
    return !getIsNonInteractiveSession()
  },
  load: () => import('./extra-usage-noninteractive.js'),
} satisfies Command
