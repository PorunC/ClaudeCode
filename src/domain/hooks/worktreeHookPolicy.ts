export type WorktreeHookExecutionResult = Readonly<{
  command: string
  succeeded: boolean
  output: string
}>

/** Apply managed-only filtering to registered callback and plugin matchers. */
export function hasApplicableRegisteredWorktreeCreateHook(
  matchers: readonly object[],
  managedOnly: boolean,
): boolean {
  return matchers.some(
    matcher => !(managedOnly && 'pluginRoot' in matcher),
  )
}

/** Select the first successful non-empty WorktreeCreate path. */
export function resolveWorktreeCreatePath(
  results: readonly WorktreeHookExecutionResult[],
): string {
  const successfulResult = results.find(
    result => result.succeeded && result.output.trim().length > 0,
  )
  if (successfulResult) return successfulResult.output.trim()

  const failedOutputs = results
    .filter(result => !result.succeeded)
    .map(
      result =>
        `${result.command}: ${result.output.trim() || 'no output'}`,
    )
  throw new Error(
    `WorktreeCreate hook failed: ${failedOutputs.join('; ') || 'no successful output'}`,
  )
}

/** Preserve the established WorktreeRemove diagnostic text. */
export function formatWorktreeRemoveFailure(
  result: WorktreeHookExecutionResult,
): string {
  return `WorktreeRemove hook failed [${result.command}]: ${result.output.trim()}`
}
