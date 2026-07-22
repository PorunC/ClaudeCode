import type { Command } from '../../commands.js'
import { commandAvailability } from '../../bootstrap/commandAvailability.js'

const installGitHubApp = {
  type: 'local-jsx',
  name: 'install-github-app',
  description: 'Set up Claude GitHub Actions for a repository',
  availability: ['claude-ai', 'console'],
  isEnabled: commandAvailability.isInstallGitHubAppEnabled,
  load: () => import('./install-github-app.js'),
} satisfies Command

export default installGitHubApp
