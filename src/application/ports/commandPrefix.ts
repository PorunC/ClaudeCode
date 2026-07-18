export type CommandPrefixResult = {
  commandPrefix: string | null
}

export type CommandSubcommandPrefixResult = CommandPrefixResult & {
  subcommandPrefixes: Map<string, CommandPrefixResult>
}

export type CommandSubcommandPrefixExtractor = {
  (
    command: string,
    abortSignal: AbortSignal,
    isNonInteractiveSession: boolean,
  ): Promise<CommandSubcommandPrefixResult | null>
  /** The production adapter keeps permission suggestions local unless overridden. */
  usesLocalPermissionSuggestions?: true
}
