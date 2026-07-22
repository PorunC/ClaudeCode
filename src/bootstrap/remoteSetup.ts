import type {
  RemoteSetupEvent,
  RemoteSetupRuntime,
} from '../application/remoteSetup/remoteSetup.js'
import { getGhAuthStatus, readGithubToken } from '../infrastructure/remoteSetup/githubCli.js'
import {
  createDefaultEnvironment,
  getCodeWebUrl,
  importGithubToken,
  isSignedIn,
} from '../infrastructure/remoteSetup/remoteSetupClient.js'
import { logEvent } from '../services/analytics/index.js'
import { openBrowser } from '../utils/browser.js'

function track(event: RemoteSetupEvent): void {
  if (event.type === 'started') {
    logEvent('tengu_remote_setup_started', {})
    return
  }
  logEvent('tengu_remote_setup_result', {
    result: event.result as never,
    ...(event.errorKind ? { error_kind: event.errorKind as never } : {}),
  })
}

/** Compose web setup application ports with restored runtime adapters. */
export const remoteSetupRuntime: RemoteSetupRuntime = {
  isSignedIn,
  getGhAuthStatus,
  readGithubToken,
  importGithubToken,
  createDefaultEnvironment,
  getCodeWebUrl,
  openBrowser,
  track,
}
