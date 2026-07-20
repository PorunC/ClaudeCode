import { basename } from 'path'
import {
  createHookMatcher,
  type IfConditionMatcher,
  type MatchedHook as ApplicationMatchedHook,
} from '../application/hooks/matchHooks.js'
import type {
  HookEvent,
  HookInput,
} from '../entrypoints/agentSdkTypes.js'
import type { AppState } from '../state/AppStateStore.js'
import { findToolByName, type Tools } from '../Tool.js'
import type { HookCallback, HookCallbackMatcher } from '../types/hooks.js'
import { logForDebugging } from '../utils/debug.js'
import {
  getHooksConfigFromSnapshot,
  shouldAllowManagedHooksOnly,
} from '../utils/hooks/hooksConfigSnapshot.js'
import {
  getSessionFunctionHooks,
  getSessionHooks,
  type FunctionHook,
  type SessionDerivedHookMatcher,
} from '../utils/hooks/sessionHooks.js'
import {
  getLegacyToolNames,
  normalizeLegacyToolName,
  permissionRuleValueFromString,
} from '../utils/permissions/permissionRuleParser.js'
import type {
  HookCommand,
  HookMatcher,
  PluginHookMatcher,
  SkillHookMatcher,
} from '../utils/settings/types.js'
import { DEFAULT_HOOK_SHELL } from '../utils/shell/shellProvider.js'
import { getRegisteredHooks } from './state.js'

type FunctionHookMatcher = {
  matcher: string
  hooks: FunctionHook[]
}

type MatchingHook = HookCommand | HookCallback | FunctionHook
type MatchingMatcher =
  | HookMatcher
  | HookCallbackMatcher
  | FunctionHookMatcher
  | PluginHookMatcher
  | SkillHookMatcher
  | SessionDerivedHookMatcher

export type MatchedHook = ApplicationMatchedHook<MatchingHook>

function getHooksConfig(
  appState: AppState | undefined,
  sessionId: string,
  hookEvent: HookEvent,
): MatchingMatcher[] {
  const hooks: MatchingMatcher[] = [
    ...(getHooksConfigFromSnapshot()?.[hookEvent] ?? []),
  ]
  const managedOnly = shouldAllowManagedHooksOnly()

  // Managed-only policy retains registered SDK callbacks but excludes plugins.
  const registeredHooks = getRegisteredHooks()?.[hookEvent]
  if (registeredHooks) {
    for (const matcher of registeredHooks) {
      if (managedOnly && 'pluginRoot' in matcher) continue
      hooks.push(matcher)
    }
  }

  // Session-scoped frontmatter and function Hooks cannot bypass managed-only.
  if (!managedOnly && appState !== undefined) {
    const sessionHooks = getSessionHooks(appState, sessionId, hookEvent).get(
      hookEvent,
    )
    if (sessionHooks) {
      for (const matcher of sessionHooks) hooks.push(matcher)
    }

    const sessionFunctionHooks = getSessionFunctionHooks(
      appState,
      sessionId,
      hookEvent,
    ).get(hookEvent)
    if (sessionFunctionHooks) {
      for (const matcher of sessionFunctionHooks) hooks.push(matcher)
    }
  }

  return hooks
}

async function prepareIfConditionMatcher(
  hookInput: HookInput,
  tools: Tools | undefined,
): Promise<IfConditionMatcher | undefined> {
  if (
    hookInput.hook_event_name !== 'PreToolUse' &&
    hookInput.hook_event_name !== 'PostToolUse' &&
    hookInput.hook_event_name !== 'PostToolUseFailure' &&
    hookInput.hook_event_name !== 'PermissionRequest'
  ) {
    return undefined
  }

  const toolName = normalizeLegacyToolName(hookInput.tool_name)
  const tool = tools && findToolByName(tools, hookInput.tool_name)
  const input = tool?.inputSchema.safeParse(hookInput.tool_input)
  const patternMatcher =
    input?.success && tool?.preparePermissionMatcher
      ? await tool.preparePermissionMatcher(input.data)
      : undefined

  return ifCondition => {
    const parsed = permissionRuleValueFromString(ifCondition)
    if (normalizeLegacyToolName(parsed.toolName) !== toolName) return false
    if (!parsed.ruleContent) return true
    return patternMatcher ? patternMatcher(parsed.ruleContent) : false
  }
}

const matchHooks = createHookMatcher<
  AppState | undefined,
  HookInput,
  HookEvent,
  Tools,
  MatchingHook,
  MatchingMatcher
>({
  getMatchers: getHooksConfig,
  getBasename: basename,
  normalizeName: normalizeLegacyToolName,
  getLegacyNames: getLegacyToolNames,
  prepareIfConditionMatcher,
  defaultShell: DEFAULT_HOOK_SHELL,
  log: logForDebugging,
})

/** Resolve the configured Hooks matching one runtime event input. */
export function getMatchingHooks(
  appState: AppState | undefined,
  sessionId: string,
  hookEvent: HookEvent,
  hookInput: HookInput,
  tools?: Tools,
): Promise<MatchedHook[]> {
  return matchHooks({
    context: appState,
    sessionId,
    hookEvent,
    hookInput,
    tools,
  })
}
