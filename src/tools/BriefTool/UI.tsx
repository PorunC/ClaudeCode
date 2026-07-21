// Compatibility facade for restored deep imports. Production composition uses
// presentationRuntime directly so the renderer itself remains dependency-free.
export {
  AttachmentList,
  renderToolResultMessage,
  renderToolUseMessage,
} from './presentationRuntime.js'
