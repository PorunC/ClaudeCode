// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to provide path and filesystem dependencies.
export {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
  userFacingName,
} from './presentationRuntime.js'
