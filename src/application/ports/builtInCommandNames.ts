export type BuiltInCommandNameProvider = (name: string) => boolean

const defaultProvider: BuiltInCommandNameProvider = () => false
let provider: BuiltInCommandNameProvider = defaultProvider

/**
 * Register the command catalog's predicate without making consumers import the
 * command composition module. The registration is intentionally tiny and keeps
 * the restored builtInCommandNames() facade as the source of truth.
 */
export function setBuiltInCommandNameProvider(
  nextProvider: BuiltInCommandNameProvider,
): void {
  provider = nextProvider
}

export function isBuiltInCommandName(name: string): boolean {
  return provider(name)
}

export function resetBuiltInCommandNameProvider(): void {
  provider = defaultProvider
}
