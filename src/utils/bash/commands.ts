// Compatibility facade for the established Bash command utility path.
export * from '../../infrastructure/shell/bashCommandParsing.js'
export {
  clearCommandPrefixCaches,
  getCommandSubcommandPrefix,
} from '../../bootstrap/bashCommandPrefix.js'
export type {
  CommandPrefixResult,
  CommandSubcommandPrefixResult,
} from '../../application/ports/commandPrefix.js'
