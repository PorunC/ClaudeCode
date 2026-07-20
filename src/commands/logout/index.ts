import type { Command } from '../../commands.js'
import { isLogoutCommandEnabled } from '../../bootstrap/logoutFeature.js'

export default {
  type: 'local-jsx',
  name: 'logout',
  description: 'Sign out from your Anthropic account',
  isEnabled: isLogoutCommandEnabled,
  load: () => import('./logout.js'),
} satisfies Command
