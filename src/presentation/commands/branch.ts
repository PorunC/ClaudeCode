import type { BranchConversationUseCase } from '../../application/session/branchConversation.js'
import type {
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js'

export type BranchCommandContext = Pick<LocalJSXCommandContext, 'resume'>

/** Parse `/branch`, invoke the use case, and map its result to CLI output. */
export async function runBranchCommand(
  branch: BranchConversationUseCase,
  onDone: LocalJSXCommandOnDone,
  context: BranchCommandContext,
  args: string | undefined,
): Promise<null> {
  const customTitle = args?.trim() || undefined

  try {
    const result = await branch({
      customTitle,
      resume: context.resume,
    })
    const titleInfo = result.requestedTitle
      ? ` "${result.requestedTitle}"`
      : ''

    if (result.kind === 'resumed') {
      onDone(
        `Branched conversation${titleInfo}. You are now in the branch.\nTo resume the original: claude -r ${result.originalSessionId}`,
        { display: 'system' },
      )
    } else {
      onDone(
        `Branched conversation${titleInfo}. Resume with: /resume ${result.sessionId}`,
      )
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown error occurred'
    onDone(`Failed to branch conversation: ${message}`)
  }

  return null
}
