import { createShowInIdePromptQueries } from '../application/ide/showInIdePrompt.js'
import { getCwd } from '../utils/cwd.js'
import { isSupportedVSCodeTerminal } from './ideTerminal.js'

export const showInIdePromptQueries =
  createShowInIdePromptQueries({
    getCwd,
    isSupportedVSCodeTerminal,
  })
