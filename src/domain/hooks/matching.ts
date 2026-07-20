export type HookMatchInput = {
  hook_event_name: string
}

export type HookPatternAliases = Readonly<{
  normalizeName(name: string): string
  getLegacyNames(canonicalName: string): string[]
}>

export type HookPatternMatchResult = {
  matches: boolean
  invalidPattern: boolean
}

export type HookMatcherCandidate<Hook> = {
  matcher?: string
  hooks: Hook[]
  pluginRoot?: string
  pluginId?: string
  pluginName?: string
  skillRoot?: string
  skillName?: string
}

export type MatchedHook<Hook> = {
  hook: Hook
  pluginRoot?: string
  pluginId?: string
  skillRoot?: string
  hookSource?: string
}

/** Select the event-specific value used by Hook matcher patterns. */
export function getHookMatchQuery(
  input: HookMatchInput,
  getBasename: (path: string) => string,
): string | undefined {
  switch (input.hook_event_name) {
    case 'PreToolUse':
    case 'PostToolUse':
    case 'PostToolUseFailure':
    case 'PermissionRequest':
    case 'PermissionDenied':
      return (input as HookMatchInput & { tool_name: string }).tool_name
    case 'SessionStart':
      return (input as HookMatchInput & { source: string }).source
    case 'Setup':
    case 'PreCompact':
    case 'PostCompact':
      return (input as HookMatchInput & { trigger: string }).trigger
    case 'Notification':
      return (input as HookMatchInput & { notification_type: string })
        .notification_type
    case 'SessionEnd':
      return (input as HookMatchInput & { reason: string }).reason
    case 'StopFailure':
      return (input as HookMatchInput & { error: string }).error
    case 'SubagentStart':
    case 'SubagentStop':
      return (input as HookMatchInput & { agent_type: string }).agent_type
    case 'Elicitation':
    case 'ElicitationResult':
      return (input as HookMatchInput & { mcp_server_name: string })
        .mcp_server_name
    case 'ConfigChange':
      return (input as HookMatchInput & { source: string }).source
    case 'InstructionsLoaded':
      return (input as HookMatchInput & { load_reason: string }).load_reason
    case 'FileChanged':
      return getBasename(
        (input as HookMatchInput & { file_path: string }).file_path,
      )
    default:
      return undefined
  }
}

/** Match one configured exact, pipe-separated, or regular-expression pattern. */
export function matchHookPattern(
  matchQuery: string,
  matcher: string,
  aliases: HookPatternAliases,
): HookPatternMatchResult {
  if (!matcher || matcher === '*') {
    return { matches: true, invalidPattern: false }
  }

  if (/^[a-zA-Z0-9_|]+$/.test(matcher)) {
    if (matcher.includes('|')) {
      const patterns = matcher
        .split('|')
        .map(pattern => aliases.normalizeName(pattern.trim()))
      return {
        matches: patterns.includes(matchQuery),
        invalidPattern: false,
      }
    }
    return {
      matches: matchQuery === aliases.normalizeName(matcher),
      invalidPattern: false,
    }
  }

  try {
    const regex = new RegExp(matcher)
    if (regex.test(matchQuery)) {
      return { matches: true, invalidPattern: false }
    }
    for (const legacyName of aliases.getLegacyNames(matchQuery)) {
      if (regex.test(legacyName)) {
        return { matches: true, invalidPattern: false }
      }
    }
    return { matches: false, invalidPattern: false }
  } catch {
    return { matches: false, invalidPattern: true }
  }
}

/** Filter matcher groups and attach their source context to each Hook. */
export function collectMatchedHooks<Hook>(
  matchers: HookMatcherCandidate<Hook>[],
  matchQuery: string | undefined,
  matchesPattern: (matchQuery: string, matcher: string) => boolean,
): MatchedHook<Hook>[] {
  const filteredMatchers = matchQuery
    ? matchers.filter(
        matcher =>
          !matcher.matcher || matchesPattern(matchQuery, matcher.matcher),
      )
    : matchers

  return filteredMatchers.flatMap(matcher => {
    const pluginRoot =
      'pluginRoot' in matcher ? matcher.pluginRoot : undefined
    const pluginId = 'pluginId' in matcher ? matcher.pluginId : undefined
    const skillRoot = 'skillRoot' in matcher ? matcher.skillRoot : undefined
    const hookSource = pluginRoot
      ? 'pluginName' in matcher
        ? `plugin:${matcher.pluginName}`
        : 'plugin'
      : skillRoot
        ? 'skillName' in matcher
          ? `skill:${matcher.skillName}`
          : 'skill'
        : 'settings'

    return matcher.hooks.map(hook => ({
      hook,
      pluginRoot,
      pluginId,
      skillRoot,
      hookSource,
    }))
  })
}
