import {
  selectCommitIdentityMode,
  type CommitIdentityMode,
} from '../domain/commands/commitIdentity.js'

export type CommitIdentityInstructionsDependencies = Readonly<{
  getUserType(): string | undefined
  isUndercover(): boolean
  getUndercoverInstructions(): string
}>

export type CommitIdentity = Readonly<{
  mode: CommitIdentityMode
  instructions: string
}>

/** Resolve live identity policy without bypassing gate short-circuits. */
export function createCommitIdentityResolver(
  dependencies: CommitIdentityInstructionsDependencies,
): () => CommitIdentity {
  return () => {
    const internalUser = dependencies.getUserType() === 'ant'
    if (!internalUser) return { mode: 'default', instructions: '' }

    const undercover = dependencies.isUndercover()
    const mode = selectCommitIdentityMode({ internalUser, undercover })
    return mode === 'undercover'
      ? {
          mode,
          instructions: dependencies.getUndercoverInstructions(),
        }
      : { mode, instructions: '' }
  }
}

export function createCommitIdentityInstructionsResolver(
  dependencies: CommitIdentityInstructionsDependencies,
): () => string {
  const resolveIdentity = createCommitIdentityResolver(dependencies)
  return () => resolveIdentity().instructions
}
