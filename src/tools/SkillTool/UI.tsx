// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to adapt Tool, SDK, schema, and command contracts.
export {
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseRejectedMessage,
} from './presentationRuntime.js'
