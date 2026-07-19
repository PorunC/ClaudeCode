export type AtMentionedFileLines = {
  filename: string
  lineStart?: number
  lineEnd?: number
}

function uniqueInInputOrder(values: readonly string[]): string[] {
  return [...new Set(values)]
}

/** Extract quoted and unquoted file mentions from user-authored text. */
export function extractAtMentionedFiles(content: string): string[] {
  const quotedAtMentionRegex = /(^|\s)@"([^"]+)"/g
  const regularAtMentionRegex = /(^|\s)@([^\s]+)\b/g
  const quotedMatches: string[] = []
  const regularMatches: string[] = []

  let match
  while ((match = quotedAtMentionRegex.exec(content)) !== null) {
    if (match[2] && !match[2].endsWith(' (agent)')) {
      quotedMatches.push(match[2])
    }
  }

  for (const regularMatch of content.match(regularAtMentionRegex) ?? []) {
    const filename = regularMatch.slice(regularMatch.indexOf('@') + 1)
    if (!filename.startsWith('"')) regularMatches.push(filename)
  }

  return uniqueInInputOrder([...quotedMatches, ...regularMatches])
}

/** Extract MCP resource mentions in the established server:URI form. */
export function extractMcpResourceMentions(content: string): string[] {
  const atMentionRegex = /(^|\s)@([^\s]+:[^\s]+)\b/g
  const matches = content.match(atMentionRegex) ?? []
  return uniqueInInputOrder(
    matches.map(match => match.slice(match.indexOf('@') + 1)),
  )
}

/** Extract legacy and autocomplete-formatted agent mentions. */
export function extractAgentMentions(content: string): string[] {
  const results: string[] = []
  const quotedAgentRegex = /(^|\s)@"([\w:.@-]+) \(agent\)"/g
  let match
  while ((match = quotedAgentRegex.exec(content)) !== null) {
    if (match[2]) results.push(match[2])
  }

  const unquotedAgentRegex = /(^|\s)@(agent-[\w:.@-]+)/g
  for (const unquotedMatch of content.match(unquotedAgentRegex) ?? []) {
    results.push(unquotedMatch.slice(unquotedMatch.indexOf('@') + 1))
  }

  return uniqueInInputOrder(results)
}

/** Split an at-mentioned file from its optional one-based line range. */
export function parseAtMentionedFileLines(
  mention: string,
): AtMentionedFileLines {
  const match = mention.match(
    /^([^#]+)(?:#L(\d+)(?:-(\d+))?)?(?:#[^#]*)?$/,
  )
  if (!match) return { filename: mention }

  const [, filename, lineStartText, lineEndText] = match
  const lineStart = lineStartText
    ? parseInt(lineStartText, 10)
    : undefined
  const lineEnd = lineEndText
    ? parseInt(lineEndText, 10)
    : lineStart
  return { filename: filename ?? mention, lineStart, lineEnd }
}
