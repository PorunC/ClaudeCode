import { isClaudeAISubscriber } from '../utils/auth.js'

export type CostCommandVisibilityDependencies = Readonly<{
  isInternalUser(): boolean
  isClaudeAISubscriber(): boolean
}>

const defaultDependencies: CostCommandVisibilityDependencies = {
  isInternalUser: () => process.env.USER_TYPE === 'ant',
  isClaudeAISubscriber,
}

/** Preserve the live command visibility policy without loading cost runtime state. */
export function isCostCommandHidden(
  dependencies: CostCommandVisibilityDependencies = defaultDependencies,
): boolean {
  if (dependencies.isInternalUser()) return false
  return dependencies.isClaudeAISubscriber()
}
