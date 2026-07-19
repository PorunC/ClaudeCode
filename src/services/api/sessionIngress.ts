// Compatibility facade for the historical session-ingress service path.
export {
  appendSessionLog,
  clearAllSessions,
  clearSession,
  getSessionLogs,
  getSessionLogsViaOAuth,
  getTeleportEvents,
} from '../../bootstrap/sessionIngress.js'
