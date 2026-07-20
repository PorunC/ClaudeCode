import { getSkillToolCommands } from '../../commands.js'
import { createContextCommands } from './commandDefinitions.js'

export { createContextCommands } from './commandDefinitions.js'

export const { context, contextNonInteractive } = createContextCommands({
  getSkillToolCommands,
})
