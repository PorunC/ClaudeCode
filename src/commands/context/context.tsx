import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'
import { getSkillToolCommands } from '../../commands.js'
import { call as callContextCommand } from './contextCommand.js'

export function call(
  onDone: LocalJSXCommandOnDone,
  context: LocalJSXCommandContext,
) {
  return callContextCommand(onDone, context, { getSkillToolCommands })
}
