import type { Command } from '../../commands.js'
import { commandAvailability } from '../../bootstrap/commandAvailability.js'

const tag = {
  type: 'local-jsx',
  name: 'tag',
  description: 'Toggle a searchable tag on the current session',
  isEnabled: commandAvailability.isInternalUser,
  argumentHint: '<tag-name>',
  load: () => import('./tag.js'),
} satisfies Command

export default tag
