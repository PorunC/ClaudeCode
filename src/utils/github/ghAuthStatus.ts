// Compatibility facade retained for restored callers.
export {
  getGhAuthStatus,
  readGithubToken,
} from '../../infrastructure/remoteSetup/githubCli.js'
export type {
  GithubAuthStatus as GhAuthStatus,
} from '../../application/remoteSetup/remoteSetup.js'
