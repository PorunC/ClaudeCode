// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to adapt Tool and SDK contracts to pure Presentation.
export {
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseQueuedMessage,
} from './presentationRuntime.js'
