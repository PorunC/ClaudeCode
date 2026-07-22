import type { Command } from '../../commands.js'
import { commandAvailability } from '../../bootstrap/commandAvailability.js'
import { hasAnthropicApiKeyAuth } from '../../utils/auth.js'

export default () =>
  ({
    type: 'local-jsx',
    name: 'login',
    description: hasAnthropicApiKeyAuth()
      ? 'Switch Anthropic accounts'
      : 'Sign in with your Anthropic account',
    isEnabled: commandAvailability.isLoginEnabled,
    load: () => import('./login.js'),
  }) satisfies Command
