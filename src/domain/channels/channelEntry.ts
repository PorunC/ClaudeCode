// dev marks entries accepted through --dangerously-load-development-channels.
// The per-entry flag prevents the bypass from leaking to approved channels.
export type ChannelEntry =
  | { kind: 'plugin'; name: string; marketplace: string; dev?: boolean }
  | { kind: 'server'; name: string; dev?: boolean }

/** Return the persisted session representation of an accepted dev channel. */
export function markDevelopmentChannel(
  entry: ChannelEntry,
): ChannelEntry {
  return { ...entry, dev: true }
}
