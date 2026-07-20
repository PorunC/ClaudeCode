import {
  deduplicateHooksByIdentity,
  type ComparableHook,
} from '../../domain/hooks/identity.js'
import {
  collectMatchedHooks,
  getHookMatchQuery,
  matchHookPattern,
  type HookMatchInput,
  type HookMatcherCandidate,
  type MatchedHook,
} from '../../domain/hooks/matching.js'

export type { MatchedHook } from '../../domain/hooks/matching.js'

export type IfConditionMatcher = (ifCondition: string) => boolean

export type HookMatchingLogOptions = {
  level: 'verbose'
}

export type MatchHooksInput<Context, Input, Event, Tools> = {
  context: Context
  sessionId: string
  hookEvent: Event
  hookInput: Input
  tools?: Tools
}

export type MatchHooksDependencies<
  Context,
  Input extends HookMatchInput,
  Event extends string,
  Tools,
  Hook extends ComparableHook,
  Matcher extends HookMatcherCandidate<Hook>,
> = Readonly<{
  getMatchers(context: Context, sessionId: string, hookEvent: Event): Matcher[]
  getBasename(path: string): string
  normalizeName(name: string): string
  getLegacyNames(canonicalName: string): string[]
  prepareIfConditionMatcher(
    hookInput: Input,
    tools: Tools | undefined,
  ): Promise<IfConditionMatcher | undefined>
  defaultShell: string
  log(message: string, options?: HookMatchingLogOptions): void
}>

function getIfCondition(hook: ComparableHook): string | undefined {
  switch (hook.type) {
    case 'command':
    case 'prompt':
    case 'agent':
    case 'http':
      return hook.if
    case 'callback':
    case 'function':
      return undefined
  }
}

/** Select and filter Hooks through injected runtime configuration ports. */
export function createHookMatcher<
  Context,
  Input extends HookMatchInput,
  Event extends string,
  Tools,
  Hook extends ComparableHook,
  Matcher extends HookMatcherCandidate<Hook>,
>(
  dependencies: MatchHooksDependencies<
    Context,
    Input,
    Event,
    Tools,
    Hook,
    Matcher
  >,
): (
  input: MatchHooksInput<Context, Input, Event, Tools>,
) => Promise<MatchedHook<Hook>[]> {
  return async ({ context, sessionId, hookEvent, hookInput, tools }) => {
    try {
      const hookMatchers = dependencies.getMatchers(
        context,
        sessionId,
        hookEvent,
      )
      const matchQuery = getHookMatchQuery(
        hookInput,
        dependencies.getBasename,
      )

      dependencies.log(
        `Getting matching hook commands for ${hookEvent} with query: ${matchQuery}`,
        { level: 'verbose' },
      )
      dependencies.log(
        `Found ${hookMatchers.length} hook matchers in settings`,
        { level: 'verbose' },
      )

      const matchedHooks = collectMatchedHooks(
        hookMatchers,
        matchQuery,
        (query, matcher) => {
          const result = matchHookPattern(query, matcher, {
            normalizeName: dependencies.normalizeName,
            getLegacyNames: dependencies.getLegacyNames,
          })
          if (result.invalidPattern) {
            dependencies.log(`Invalid regex pattern in hook matcher: ${matcher}`)
          }
          return result.matches
        },
      )

      const uniqueHooks = deduplicateHooksByIdentity(
        matchedHooks,
        dependencies.defaultShell,
      )
      if (uniqueHooks === matchedHooks) return matchedHooks

      const hasIfCondition = uniqueHooks.some(entry =>
        Boolean(getIfCondition(entry.hook)),
      )
      const ifMatcher = hasIfCondition
        ? await dependencies.prepareIfConditionMatcher(hookInput, tools)
        : undefined
      const ifFilteredHooks = uniqueHooks.filter(entry => {
        const ifCondition = getIfCondition(entry.hook)
        if (!ifCondition) return true
        if (!ifMatcher) {
          dependencies.log(
            `Hook if condition "${ifCondition}" cannot be evaluated for non-tool event ${hookInput.hook_event_name}`,
          )
          return false
        }
        if (ifMatcher(ifCondition)) return true
        dependencies.log(
          `Skipping hook due to if condition "${ifCondition}" not matching`,
        )
        return false
      })

      const filteredHooks =
        hookEvent === 'SessionStart' || hookEvent === 'Setup'
          ? ifFilteredHooks.filter(entry => {
              if (entry.hook.type !== 'http') return true
              dependencies.log(
                `Skipping HTTP hook ${entry.hook.url} — HTTP hooks are not supported for ${hookEvent}`,
              )
              return false
            })
          : ifFilteredHooks

      dependencies.log(
        `Matched ${filteredHooks.length} unique hooks for query "${matchQuery || 'no match query'}" (${matchedHooks.length} before deduplication)`,
        { level: 'verbose' },
      )
      return filteredHooks
    } catch {
      return []
    }
  }
}
