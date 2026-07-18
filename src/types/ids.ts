// Compatibility facade for callers that still import the legacy types path.
export {
  asAgentId,
  asSessionId,
  toAgentId,
} from '../domain/conversation/ids.js'
export type { AgentId, SessionId } from '../domain/conversation/ids.js'
