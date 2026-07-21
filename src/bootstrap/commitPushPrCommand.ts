import {
  createCommitPushPrCommandUseCase,
  type CommitPushPrPromptInput,
} from '../application/commands/commitPushPrCommand.js'
import { createCommitPushPrCommand } from '../presentation/commands/commitPushPr.js'
import type { ToolUseContext } from '../Tool.js'
import {
  getAttributionTexts,
  getEnhancedPRAttribution,
} from '../utils/attribution.js'
import { getDefaultBranch } from '../utils/git.js'
import { executeShellCommandsInPrompt } from '../utils/promptShellExecution.js'
import {
  getUndercoverInstructions,
  isUndercover,
} from '../utils/undercover.js'
import {
  createCommitIdentityResolver,
  type CommitIdentity,
} from './commitIdentity.js'
import { withPromptCommandTools } from './promptCommandTools.js'

export type CommitPushPrPromptInputDependencies = Readonly<{
  getAttributionTexts(): { commit: string; pr: string }
  getSafeUser(): string | undefined
  getUsername(): string | undefined
  resolveIdentity(): CommitIdentity
}>

/** Resolve live prompt values in their historical evaluation order. */
export function createCommitPushPrPromptInputResolver(
  dependencies: CommitPushPrPromptInputDependencies,
): (
  defaultBranch: string,
  enhancedPrAttribution?: string,
) => CommitPushPrPromptInput {
  return (defaultBranch, enhancedPrAttribution) => {
    const { commit: commitAttribution, pr: defaultPrAttribution } =
      dependencies.getAttributionTexts()
    const prAttribution = enhancedPrAttribution ?? defaultPrAttribution
    const safeUser = dependencies.getSafeUser() || ''
    const username = dependencies.getUsername() || ''
    const identity = dependencies.resolveIdentity()

    return {
      defaultBranch,
      commitAttribution,
      prAttribution,
      safeUser,
      username,
      identityMode: identity.mode,
      identityInstructions: identity.instructions,
    }
  }
}

const resolveIdentity = createCommitIdentityResolver({
  getUserType: () => process.env.USER_TYPE,
  isUndercover,
  getUndercoverInstructions,
})

const resolvePromptInput = createCommitPushPrPromptInputResolver({
  getAttributionTexts,
  getSafeUser: () => process.env.SAFEUSER,
  getUsername: () => process.env.USER,
  resolveIdentity,
})

const commitPushPrCommandUseCase =
  createCommitPushPrCommandUseCase<ToolUseContext>({
    getDefaultBranch,
    getEnhancedPrAttribution: context =>
      getEnhancedPRAttribution(context.getAppState),
    resolvePromptInput,
    withAllowedCommandTools: withPromptCommandTools,
    executePrompt: (prompt, context) =>
      executeShellCommandsInPrompt(prompt, context, '/commit-push-pr'),
  })

/** Production PR command with Git, attribution, and shell adapters composed. */
export const commitPushPrCommand = createCommitPushPrCommand(
  commitPushPrCommandUseCase,
)
