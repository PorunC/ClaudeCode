// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to provide path and SDK type dependencies.
export {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseRejectedMessage,
} from './presentationRuntime.js'
