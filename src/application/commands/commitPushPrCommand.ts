import type { CommitIdentityMode } from '../../domain/commands/commitIdentity.js'

export const COMMIT_PUSH_PR_ALLOWED_TOOLS = [
  'Bash(git checkout --branch:*)',
  'Bash(git checkout -b:*)',
  'Bash(git add:*)',
  'Bash(git status:*)',
  'Bash(git push:*)',
  'Bash(git commit:*)',
  'Bash(gh pr create:*)',
  'Bash(gh pr edit:*)',
  'Bash(gh pr view:*)',
  'Bash(gh pr merge:*)',
  'ToolSearch',
  'mcp__slack__send_message',
  'mcp__claude_ai_Slack__slack_send_message',
]

export type CommitPushPrPromptInput = Readonly<{
  defaultBranch: string
  commitAttribution: string
  prAttribution: string
  safeUser: string
  username: string
  identityMode: CommitIdentityMode
  identityInstructions: string
}>

export type CommitPushPrPromptFormatter = (
  input: CommitPushPrPromptInput,
  additionalInstructions?: string,
) => string

export type CommitPushPrCommandUseCase<Context> = Readonly<{
  getContentLength(formatPrompt: CommitPushPrPromptFormatter): number
  execute(
    context: Context,
    additionalInstructions: string | undefined,
    formatPrompt: CommitPushPrPromptFormatter,
  ): Promise<string>
}>

export type CommitPushPrCommandDependencies<Context> = Readonly<{
  getDefaultBranch(): Promise<string>
  getEnhancedPrAttribution(context: Context): Promise<string>
  resolvePromptInput(
    defaultBranch: string,
    enhancedPrAttribution?: string,
  ): CommitPushPrPromptInput
  withAllowedCommandTools(
    context: Context,
    allowedTools: string[],
  ): Context
  executePrompt(prompt: string, context: Context): Promise<string>
}>

/** Resolve Git/attribution inputs concurrently, then execute the PR prompt. */
export function createCommitPushPrCommandUseCase<Context>(
  dependencies: CommitPushPrCommandDependencies<Context>,
  allowedTools: string[] = COMMIT_PUSH_PR_ALLOWED_TOOLS,
): CommitPushPrCommandUseCase<Context> {
  return {
    getContentLength: formatPrompt =>
      formatPrompt(dependencies.resolvePromptInput('main')).length,
    execute: async (context, additionalInstructions, formatPrompt) => {
      const [defaultBranch, enhancedPrAttribution] = await Promise.all([
        dependencies.getDefaultBranch(),
        dependencies.getEnhancedPrAttribution(context),
      ])
      const prompt = formatPrompt(
        dependencies.resolvePromptInput(
          defaultBranch,
          enhancedPrAttribution,
        ),
        additionalInstructions,
      )
      const executionContext = dependencies.withAllowedCommandTools(
        context,
        allowedTools,
      )
      return dependencies.executePrompt(prompt, executionContext)
    },
  }
}
