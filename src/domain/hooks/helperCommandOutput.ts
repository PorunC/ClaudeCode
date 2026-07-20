/** Normalize a successful StatusLine command response for terminal display. */
export function normalizeStatusLineOutput(stdout: string): string | undefined {
  const output = stdout
    .trim()
    .split('\n')
    .flatMap(line => line.trim() || [])
    .join('\n')
  return output || undefined
}

/** Project a successful FileSuggestion response into non-empty paths. */
export function parseFileSuggestionOutput(stdout: string): string[] {
  return stdout
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
}
