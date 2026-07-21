export const COMMIT_ALLOWED_TOOLS = [
  'Bash(git add:*)',
  'Bash(git status:*)',
  'Bash(git commit:*)',
]

export type CommitPromptInput = Readonly<{
  commitAttribution: string | undefined
  identityInstructions: string
}>

export type CommitPromptFormatter = (input: CommitPromptInput) => string

export type CommitCommandUseCase<Context> = (
  context: Context,
  formatPrompt: CommitPromptFormatter,
) => Promise<string>

export type CommitCommandDependencies<Context> = Readonly<{
  resolvePromptInput(): CommitPromptInput
  withAllowedCommandTools(
    context: Context,
    allowedTools: string[],
  ): Context
  executePrompt(prompt: string, context: Context): Promise<string>
}>

/** Prepare and execute the dynamic `/commit` prompt through injected ports. */
export function createCommitCommandUseCase<Context>(
  dependencies: CommitCommandDependencies<Context>,
  allowedTools: string[] = COMMIT_ALLOWED_TOOLS,
): CommitCommandUseCase<Context> {
  return async (context, formatPrompt) => {
    const prompt = formatPrompt(dependencies.resolvePromptInput())
    const executionContext = dependencies.withAllowedCommandTools(
      context,
      allowedTools,
    )
    return dependencies.executePrompt(prompt, executionContext)
  }
}
