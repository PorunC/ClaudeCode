// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to provide path and error-marker dependencies.
export {
  getToolUseSummary,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
} from './presentationRuntime.js'
