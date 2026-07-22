// Compatibility facade for restored callers. New production code composes the
// remote setup adapters through bootstrap/remoteSetup.ts.
export {
  createDefaultEnvironment,
  getCodeWebUrl,
  importGithubToken,
  isSignedIn,
} from '../../infrastructure/remoteSetup/remoteSetupClient.js'
export { RedactedGithubToken } from '../../application/remoteSetup/remoteSetup.js'
export type {
  ImportTokenError,
  ImportTokenResult,
} from '../../application/remoteSetup/remoteSetup.js'
