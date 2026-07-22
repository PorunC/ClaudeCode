import type { Command } from '../../commands.js'
import { commandAvailability } from '../../bootstrap/commandAvailability.js'

const feedback = {
  aliases: ['bug'],
  type: 'local-jsx',
  name: 'feedback',
  description: `Submit feedback about Claude Code`,
  argumentHint: '[report]',
  isEnabled: commandAvailability.isFeedbackEnabled,
  load: () => import('./feedback.js'),
} satisfies Command

export default feedback
