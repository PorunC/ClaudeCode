export type SessionEndHookTimeoutEnvironment = Readonly<
  Record<string, string | undefined>
>

/** Read the live SessionEnd hook timeout override without normalizing it. */
export function readSessionEndHookTimeoutOverride(
  environment: SessionEndHookTimeoutEnvironment = process.env,
): string | undefined {
  return environment.CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS
}
