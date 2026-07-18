export type It2SetupDecision = 'installed' | 'use-tmux' | 'cancelled'

export type RequestIt2Setup = (
  tmuxAvailable: boolean,
) => Promise<It2SetupDecision>
