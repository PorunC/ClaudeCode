// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime to provide environment, app-state, and Tool dependencies.
export {
  BackgroundHint,
  renderToolResultMessage,
  renderToolUseErrorMessage,
  renderToolUseMessage,
  renderToolUseProgressMessage,
  renderToolUseQueuedMessage,
} from './presentationRuntime.js'
