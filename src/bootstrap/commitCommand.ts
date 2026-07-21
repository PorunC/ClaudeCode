import {
  createCommitCommandUseCase,
  type CommitPromptInput,
} from '../application/commands/commitCommand.js'
import { selectCommitIdentityMode } from '../domain/commands/commitIdentity.js'
import { createCommitCommand } from '../presentation/commands/commit.js'
import type { ToolUseContext } from '../Tool.js'
import { getAttributionTexts } from '../utils/attribution.js'
import { executeShellCommandsInPrompt } from '../utils/promptShellExecution.js'
import {
  getUndercoverInstructions,
  isUndercover,
} from '../utils/undercover.js'

export type CommitIdentityInstructionsDependencies = Readonly<{
  getUserType(): string | undefined
  isUndercover(): boolean
  getUndercoverInstructions(): string
}>

/** Resolve live identity instructions without bypassing gate short-circuits. */
export function createCommitIdentityInstructionsResolver(
  dependencies: CommitIdentityInstructionsDependencies,
): () => string {
  return () => {
    const internalUser = dependencies.getUserType() === 'ant'
    if (!internalUser) return ''

    const undercover = dependencies.isUndercover()
    if (
      selectCommitIdentityMode({ internalUser, undercover }) === 'default'
    ) {
      return ''
    }
    return dependencies.getUndercoverInstructions()
  }
}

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

/** Add command-scoped shell permissions without mutating live AppState. */
export function withCommitCommandTools(
  context: ToolUseContext,
  allowedTools: string[],
): ToolUseContext {
  return {
    ...context,
    getAppState() {
      const appState = context.getAppState()
      return {
        ...appState,
        toolPermissionContext: {
          ...appState.toolPermissionContext,
          alwaysAllowRules: {
            ...appState.toolPermissionContext.alwaysAllowRules,
            command: allowedTools,
          },
        },
      }
    },
  }
}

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
