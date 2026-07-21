import {
  createCommitCommandUseCase,
  type CommitPromptInput,
} from '../application/commands/commitCommand.js'
import { createCommitCommand } from '../presentation/commands/commit.js'
import type { ToolUseContext } from '../Tool.js'
import { getAttributionTexts } from '../utils/attribution.js'
import { executeShellCommandsInPrompt } from '../utils/promptShellExecution.js'
import {
  getUndercoverInstructions,
  isUndercover,
} from '../utils/undercover.js'
import { createCommitIdentityInstructionsResolver } from './commitIdentity.js'
import { withPromptCommandTools } from './promptCommandTools.js'

export { createCommitIdentityInstructionsResolver }
export type {
  CommitIdentityInstructionsDependencies,
} from './commitIdentity.js'

export type CommitPromptInputDependencies = Readonly<{
  getCommitAttribution(): string | undefined
  resolveIdentityInstructions(): string
}>

/** Preserve attribution-before-gate evaluation for every command invocation. */
export function createCommitPromptInputResolver(
  dependencies: CommitPromptInputDependencies,
): () => CommitPromptInput {
  return () => ({
    commitAttribution: dependencies.getCommitAttribution(),
    identityInstructions: dependencies.resolveIdentityInstructions(),
  })
}

export const withCommitCommandTools = withPromptCommandTools

const resolveIdentityInstructions =
  createCommitIdentityInstructionsResolver({
    getUserType: () => process.env.USER_TYPE,
    isUndercover,
    getUndercoverInstructions,
  })

const resolvePromptInput = createCommitPromptInputResolver({
  getCommitAttribution: () => getAttributionTexts().commit,
  resolveIdentityInstructions,
})

const commitCommandUseCase = createCommitCommandUseCase<ToolUseContext>({
  resolvePromptInput,
  withAllowedCommandTools: withCommitCommandTools,
  executePrompt: (prompt, context) =>
    executeShellCommandsInPrompt(prompt, context, '/commit'),
})

/** Production `/commit` command with identity and shell adapters composed. */
export const commitCommand = createCommitCommand(commitCommandUseCase)
