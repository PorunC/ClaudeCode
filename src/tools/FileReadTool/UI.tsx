// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to provide path and external-system dependencies.
export {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseTag,
  userFacingName,
} from './presentationRuntime.js'
