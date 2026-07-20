import {
  createSessionTranscriptPaths,
  getProjectDir,
} from '../infrastructure/session/sessionPaths.js'
import {
  getOriginalCwd,
  getSessionId,
  getSessionProjectDir,
} from './state.js'

const paths = createSessionTranscriptPaths({
  getCurrentSessionId: getSessionId,
  getSessionProjectDir,
  getOriginalCwd,
  getProjectDir,
})

export const getTranscriptPath = paths.getTranscriptPath
export const getTranscriptPathForSession = paths.getTranscriptPathForSession
