import { AsyncLocalStorage } from 'async_hooks'
import { isAbsolute, resolve } from 'path'
import { logEvent } from '../services/analytics/index.js'
import {
  getCwdState,
  getOriginalCwd,
  setCwdState,
} from '../bootstrap/state.js'
import { isENOENT } from './errors.js'
import { getFsImplementation } from './fsOperations.js'

const cwdOverrideStorage = new AsyncLocalStorage<string>()

/**
 * Run a function with an overridden working directory for the current async context.
 * All calls to pwd()/getCwd() within the function (and its async descendants) will
 * return the overridden cwd instead of the global one. This enables concurrent
 * agents to each see their own working directory without affecting each other.
 */
export function runWithCwdOverride<T>(cwd: string, fn: () => T): T {
  return cwdOverrideStorage.run(cwd, fn)
}

/**
 * Get the current working directory
 */
export function pwd(): string {
  return cwdOverrideStorage.getStore() ?? getCwdState()
}

/**
 * Get the current working directory or the original working directory if the current one is not available
 */
export function getCwd(): string {
  try {
    return pwd()
  } catch {
    return getOriginalCwd()
  }
}

/** Resolve and store the process-wide working directory used by shell tools. */
export function setCwd(path: string, relativeTo?: string): void {
  const resolved = isAbsolute(path)
    ? path
    : resolve(relativeTo || getFsImplementation().cwd(), path)
  // Resolve symlinks to match pwd -P. realpathSync also avoids a separate
  // existsSync pre-check and its time-of-check/time-of-use race.
  let physicalPath: string
  try {
    physicalPath = getFsImplementation().realpathSync(resolved)
  } catch (error) {
    if (isENOENT(error)) {
      throw new Error(`Path "${resolved}" does not exist`)
    }
    throw error
  }

  setCwdState(physicalPath)
  if (process.env.NODE_ENV !== 'test') {
    try {
      logEvent('tengu_shell_set_cwd', { success: true })
    } catch {
      // Cwd changes must not fail when analytics is unavailable.
    }
  }
}
