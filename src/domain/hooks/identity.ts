export type ComparableHook =
  | {
      type: 'command'
      command: string
      shell?: string
      if?: string
    }
  | {
      type: 'prompt' | 'agent'
      prompt: string
      if?: string
    }
  | {
      type: 'http'
      url: string
      if?: string
    }
  | {
      type: 'callback' | 'function'
    }

export type HookWithIdentityContext = {
  hook: ComparableHook
  pluginRoot?: string
  skillRoot?: string
}

/**
 * Compare the stable identity fields used to add, remove, and find hooks.
 * Runtime-only callback and function hooks deliberately have no stable
 * identity.
 */
export function isHookEqual(
  a: ComparableHook,
  b: ComparableHook,
  defaultShell = 'bash',
): boolean {
  if (a.type !== b.type) return false

  const sameIf = (x: { if?: string }, y: { if?: string }) =>
    (x.if ?? '') === (y.if ?? '')

  switch (a.type) {
    case 'command':
      return (
        b.type === 'command' &&
        a.command === b.command &&
        (a.shell ?? defaultShell) === (b.shell ?? defaultShell) &&
        sameIf(a, b)
      )
    case 'prompt':
      return b.type === 'prompt' && a.prompt === b.prompt && sameIf(a, b)
    case 'agent':
      return b.type === 'agent' && a.prompt === b.prompt && sameIf(a, b)
    case 'http':
      return b.type === 'http' && a.url === b.url && sameIf(a, b)
    case 'callback':
    case 'function':
      return false
  }
}

function hookIdentityPayload(
  hook: ComparableHook,
  defaultShell: string,
): string {
  const ifCondition = 'if' in hook ? (hook.if ?? '') : ''

  switch (hook.type) {
    case 'command':
      return `${hook.shell ?? defaultShell}\0${hook.command}\0${ifCondition}`
    case 'prompt':
    case 'agent':
      return `${hook.prompt}\0${ifCondition}`
    case 'http':
      return `${hook.url}\0${ifCondition}`
    case 'callback':
    case 'function':
      return ''
  }
}

function hookIdentityKey(
  entry: HookWithIdentityContext,
  defaultShell: string,
): string {
  const source = entry.pluginRoot ?? entry.skillRoot ?? ''
  return `${source}\0${hookIdentityPayload(entry.hook, defaultShell)}`
}

/**
 * Deduplicate persisted hooks within their source namespace.
 *
 * The last definition wins while retaining the first key position, matching
 * JavaScript Map construction. Runtime callback and function hooks remain
 * unique and preserve their original references.
 */
export function deduplicateHooksByIdentity<
  Entry extends HookWithIdentityContext,
>(entries: Entry[], defaultShell = 'bash'): Entry[] {
  if (
    entries.every(
      entry =>
        entry.hook.type === 'callback' || entry.hook.type === 'function',
    )
  ) {
    return entries
  }

  const unique = (type: 'command' | 'prompt' | 'agent' | 'http') =>
    Array.from(
      new Map(
        entries
          .filter(entry => entry.hook.type === type)
          .map(entry => [hookIdentityKey(entry, defaultShell), entry]),
      ).values(),
    )

  return [
    ...unique('command'),
    ...unique('prompt'),
    ...unique('agent'),
    ...unique('http'),
    ...entries.filter(entry => entry.hook.type === 'callback'),
    ...entries.filter(entry => entry.hook.type === 'function'),
  ]
}
