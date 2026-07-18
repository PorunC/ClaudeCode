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
      type: 'function'
    }

/**
 * Compare the stable identity fields used to add, remove, and find hooks.
 * Runtime-only function hooks deliberately have no stable identity.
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
    case 'function':
      return false
  }
}
