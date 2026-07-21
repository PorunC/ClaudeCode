import { SandboxManager } from '../../utils/sandbox/sandbox-adapter.js'

/** Read the sandbox runtime state through its legacy manager adapter. */
export function isSandboxingEnabled(): boolean {
  return SandboxManager.isSandboxingEnabled()
}
