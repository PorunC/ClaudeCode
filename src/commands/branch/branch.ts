import { branchConversationUseCase } from '../../bootstrap/branchCommand.js'
import { runBranchCommand } from '../../presentation/commands/branch.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'

export { deriveFirstPrompt } from '../../domain/session/conversationBranch.js'

/** Compatibility composition point for the lazy-loaded branch command. */
export async function call(
  onDone: LocalJSXCommandOnDone,
  context: LocalJSXCommandContext,
  args: string,
): Promise<null> {
  return runBranchCommand(
    branchConversationUseCase,
    onDone,
    context,
    args,
  )
}
