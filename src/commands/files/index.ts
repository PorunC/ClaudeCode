import type { Command } from '../../commands.js'
import { isFilesCommandEnabled } from '../../bootstrap/filesFeature.js'

const files = {
  type: 'local',
  name: 'files',
  description: 'List all files currently in context',
  isEnabled: isFilesCommandEnabled,
  supportsNonInteractive: true,
  load: () => import('./files.js'),
} satisfies Command

export default files
