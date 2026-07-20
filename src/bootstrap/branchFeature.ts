import { feature } from 'bun:bundle'

/** Compile-time alias binding for restored builds with a dedicated fork command. */
export const branchCommandAliases: string[] = feature('FORK_SUBAGENT')
  ? []
  : ['fork']
