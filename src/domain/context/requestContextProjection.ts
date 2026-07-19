export type RequestContext = Readonly<Record<string, string>>

export function appendSystemContext(
  systemPrompt: readonly string[],
  context: RequestContext,
): string[] {
  return [
    ...systemPrompt,
    Object.entries(context)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n'),
  ].filter(Boolean)
}

export function buildUserContextReminder(
  context: RequestContext,
): string | null {
  const entries = Object.entries(context)
  if (entries.length === 0) {
    return null
  }

  return `<system-reminder>\nAs you answer the user's questions, you can use the following context:\n${entries
    .map(([key, value]) => `# ${key}\n${value}`)
    .join('\n')}

      IMPORTANT: this context may or may not be relevant to your tasks. You should not respond to this context unless it is highly relevant to your task.\n</system-reminder>\n`
}
