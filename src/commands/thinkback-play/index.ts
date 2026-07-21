import type { Command } from '../../commands.js'
import { isThinkbackPlayEnabled } from '../../bootstrap/thinkbackPlayCommandGate.js'

// Hidden command that just plays the animation
// Called by the thinkback skill after generation is complete
const thinkbackPlay = {
  type: 'local',
  name: 'thinkback-play',
  description: 'Play the thinkback animation',
  isEnabled: isThinkbackPlayEnabled,
  isHidden: true,
  supportsNonInteractive: false,
  load: () => import('./thinkback-play.js'),
} satisfies Command

export default thinkbackPlay
