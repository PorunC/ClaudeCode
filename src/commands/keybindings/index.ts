import type { Command } from '../../commands.js'
import { isKeybindingsCommandEnabled } from '../../bootstrap/keybindingsFeature.js'

const keybindings = {
  name: 'keybindings',
  description: 'Open or create your keybindings configuration file',
  isEnabled: isKeybindingsCommandEnabled,
  supportsNonInteractive: false,
  type: 'local',
  load: () => import('./keybindings.js'),
} satisfies Command

export default keybindings
