import type { ToolUseContext } from '../../Tool.js'
import { getSkillToolCommands } from '../../commands.js'
import {
  call as callContextCommand,
  collectContextData as collectContextDataCore,
  type CollectContextDataInput,
} from './contextNonInteractiveCommand.js'

export function collectContextData(context: CollectContextDataInput) {
  return collectContextDataCore(context, { getSkillToolCommands })
}

export function call(args: string, context: ToolUseContext) {
  return callContextCommand(args, context, { getSkillToolCommands })
}
