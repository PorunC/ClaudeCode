export type SessionEndHookResultFields = {
  command: string
  succeeded: boolean
  output: string
}

/** Project one failed SessionEnd Hook result into its established diagnostic. */
export function formatSessionEndHookFailure(
  result: SessionEndHookResultFields,
): string | undefined {
  if (result.succeeded || !result.output) return undefined
  return `SessionEnd hook [${result.command}] failed: ${result.output}\n`
}
