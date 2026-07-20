import { copyAssistantResponseUseCase } from '../../bootstrap/copyCommand.js'
import {
  collectRecentAssistantTexts,
  fileExtension,
} from '../../domain/conversation/copyContent.js'
import { runCopyCommand } from '../../presentation/commands/copy.js'
import type { LocalJSXCommandCall } from '../../types/command.js'

export { collectRecentAssistantTexts, fileExtension }

/** Compatibility composition point for the lazy-loaded copy command. */
export const call: LocalJSXCommandCall = async (
  onDone,
  context,
  args,
) => runCopyCommand(
  copyAssistantResponseUseCase,
  onDone,
  context.messages,
  args,
)
