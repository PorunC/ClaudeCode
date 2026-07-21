export type CommitIdentityMode = 'default' | 'undercover'

export type CommitIdentityInputs = Readonly<{
  internalUser: boolean
  undercover: boolean
}>

/** Select whether commit instructions must hide internal identity details. */
export function selectCommitIdentityMode({
  internalUser,
  undercover,
}: CommitIdentityInputs): CommitIdentityMode {
  return internalUser && undercover ? 'undercover' : 'default'
}
